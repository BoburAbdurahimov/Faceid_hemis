import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

/**
 * GET /api/comments?targetType=...&targetId=...
 * Get comments for a specific target.
 */
export async function GET(request: NextRequest) {
  try {
    await requireAuth(request);
    const { searchParams } = new URL(request.url);
    const targetType = searchParams.get('targetType');
    const targetId = searchParams.get('targetId');

    if (!targetType || !targetId) {
      return errorResponse('targetType va targetId talab qilinadi', 400);
    }

    const comments = await prisma.comment.findMany({
      where: { targetType, targetId },
      include: {
        user: { select: { id: true, name: true, role: true, avatar: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    return successResponse(comments);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
    console.error('Get comments error:', error);
    return errorResponse('Internal server error', 500);
  }
}

/**
 * POST /api/comments
 * Add a comment.
 * Body: { targetType, targetId, content }
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const body = await request.json();
    const { targetType, targetId, content } = body;

    if (!targetType || !targetId || !content?.trim()) {
      return errorResponse('targetType, targetId va content talab qilinadi', 400);
    }

    const comment = await prisma.comment.create({
      data: {
        userId: user.userId,
        targetType,
        targetId,
        content: content.trim(),
      },
      include: {
        user: { select: { id: true, name: true, role: true, avatar: true } },
      },
    });

    // Notify the other party
    try {
      if (targetType === 'independent_submission') {
        const sub = await prisma.independentSubmission.findUnique({
          where: { id: targetId },
          include: {
            student: { select: { userId: true } },
            work: { select: { title: true, topic: { select: { groupId: true } } } },
          },
        });
        if (sub) {
          // If teacher commented, notify student
          if (user.role === 'TEACHER') {
            await prisma.notification.create({
              data: {
                userId: sub.student.userId,
                type: 'COMMENT',
                title: 'Yangi izoh',
                content: `O'qituvchi "${sub.work.title}" mustaqil ishiga izoh qoldirdi`,
                link: `/dashboard/independent/${sub.workId}`,
              },
            });
          }
          // If student commented, notify teachers
          if (user.role === 'STUDENT') {
            const teachers = await prisma.groupTeacher.findMany({
              where: { groupId: sub.work.topic.groupId },
              include: { teacher: { select: { userId: true } } },
            });
            const teacherIds = [...new Set(teachers.map(t => t.teacher.userId))];
            if (teacherIds.length > 0) {
              await prisma.notification.createMany({
                data: teacherIds.map(uid => ({
                  userId: uid,
                  type: 'COMMENT' as const,
                  title: 'Yangi izoh',
                  content: `Talaba "${sub.work.title}" mustaqil ishiga izoh qoldirdi`,
                  link: `/dashboard/independent/${sub.workId}`,
                })),
              });
            }
          }
        }
      }
    } catch (e) { console.error('Comment notification error:', e); }

    return successResponse(comment, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
    }
    console.error('Create comment error:', error);
    return errorResponse('Internal server error', 500);
  }
}
