import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth, verifyTeacherAccess } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

/**
 * GET /api/independent?topicId=...
 * List independent works for a topic.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const { searchParams } = new URL(request.url);
    const topicId = searchParams.get('topicId');

    if (!topicId) return errorResponse('topicId talab qilinadi', 400);

    const works = await prisma.independentWork.findMany({
      where: { topicId },
      include: {
        topic: { select: { title: true, subject: { select: { name: true, color: true } } } },
        _count: { select: { submissions: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    // If student, attach their submission status
    if (user.role === 'STUDENT') {
      const profile = await prisma.studentProfile.findUnique({ where: { userId: user.userId } });
      if (profile) {
        const subs = await prisma.independentSubmission.findMany({
          where: { studentId: profile.id, workId: { in: works.map(w => w.id) } },
          select: { workId: true, status: true, grade: true },
        });
        const subMap: Record<string, { status: string; grade: number | null }> = {};
        subs.forEach(s => { subMap[s.workId] = { status: s.status, grade: s.grade }; });
        return successResponse(works.map(w => ({ ...w, mySubmission: subMap[w.id] || null })));
      }
    }

    return successResponse(works);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
    console.error('Get independent works error:', error);
    return errorResponse('Internal server error', 500);
  }
}

/**
 * POST /api/independent
 * Create a new independent work. Teacher-only.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request, ['TEACHER']);
    const body = await request.json();
    const { topicId, title, description, dueDate, totalPoints } = body;

    if (!topicId || !title || !description || !dueDate) {
      return errorResponse('topicId, title, description va dueDate talab qilinadi', 400);
    }

    if (user.role === 'TEACHER') {
      const topic = await prisma.topic.findUnique({
        where: { id: topicId },
        select: { groupId: true, subjectId: true },
      });
      if (!topic) {
        return errorResponse('Mavzu topilmadi', 404);
      }
      const hasAccess = await verifyTeacherAccess(user.userId, topic.groupId, topic.subjectId);
      if (!hasAccess) {
        return errorResponse('Siz bu guruh va fanga biriktirilmagansiz', 403);
      }
    }

    const work = await prisma.independentWork.create({
      data: {
        topicId,
        title,
        description,
        dueDate: new Date(dueDate),
        totalPoints: totalPoints || 100,
        createdBy: user.userId,
      },
    });

    // Notify students in the group
    try {
      const topic = await prisma.topic.findUnique({ where: { id: topicId }, select: { groupId: true, title: true } });
      if (topic) {
        const students = await prisma.studentProfile.findMany({
          where: { groupId: topic.groupId },
          select: { userId: true },
        });
        if (students.length > 0) {
          await prisma.notification.createMany({
            data: students.map(s => ({
              userId: s.userId,
              type: 'INDEPENDENT' as const,
              title: 'Yangi mustaqil ish',
              content: `"${title}" — muddat: ${new Date(dueDate).toLocaleDateString('uz-UZ')}`,
              link: `/dashboard/independent/${work.id}`,
            })),
          });
        }
      }
    } catch (e) { console.error('Notification error:', e); }

    return successResponse(work, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Create independent work error:', error);
    return errorResponse('Internal server error', 500);
  }
}
