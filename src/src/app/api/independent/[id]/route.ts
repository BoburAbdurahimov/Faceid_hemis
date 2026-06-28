import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

/**
 * GET /api/independent/[id]
 * Get a single independent work with submissions.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(request);
    const { id } = await params;

    const work = await prisma.independentWork.findUnique({
      where: { id },
      include: {
        topic: {
          select: {
            id: true, title: true,
            subject: { select: { name: true, color: true } },
            group: { select: { name: true } },
            materials: { select: { id: true }, orderBy: { order: 'asc' } },
          },
        },
        submissions: user.role === 'TEACHER' ? {
          include: {
            student: {
              include: { user: { select: { id: true, name: true } } },
            },
          },
          orderBy: { createdAt: 'desc' },
        } : false,
      },
    });

    if (!work) return errorResponse('Mustaqil ish topilmadi', 404);

    // If student, only get their own submission
    let mySubmission = null;
    if (user.role === 'STUDENT') {
      const profile = await prisma.studentProfile.findUnique({ where: { userId: user.userId } });
      if (profile) {
        mySubmission = await prisma.independentSubmission.findUnique({
          where: { workId_studentId: { workId: id, studentId: profile.id } },
        });
      }

      // Check if resources are completed (gate check)
      if (profile && work.topic.materials.length > 0) {
        const completedCount = await prisma.resourceProgress.count({
          where: {
            studentId: profile.id,
            materialId: { in: work.topic.materials.map(m => m.id) },
            completed: true,
          },
        });
        const allDone = completedCount >= work.topic.materials.length;
        return successResponse({ ...work, mySubmission, resourcesCompleted: allDone, submissions: undefined });
      }

      return successResponse({ ...work, mySubmission, resourcesCompleted: true, submissions: undefined });
    }

    // Load comments for each submission (teacher view)
    const submissionIds = work.submissions ? work.submissions.map((s: { id: string }) => s.id) : [];
    const comments = submissionIds.length > 0
      ? await prisma.comment.findMany({
          where: { targetType: 'independent_submission', targetId: { in: submissionIds } },
          include: { user: { select: { name: true, role: true } } },
          orderBy: { createdAt: 'asc' },
        })
      : [];

    const commentsByTarget: Record<string, typeof comments> = {};
    comments.forEach(c => {
      if (!commentsByTarget[c.targetId]) commentsByTarget[c.targetId] = [];
      commentsByTarget[c.targetId].push(c);
    });

    return successResponse({ ...work, commentsByTarget });
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
    console.error('Get independent work error:', error);
    return errorResponse('Internal server error', 500);
  }
}

/**
 * DELETE /api/independent/[id]
 * Delete independent work. Teacher-only.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(request, ['TEACHER']);
    const { id } = await params;
    await prisma.independentWork.delete({ where: { id } });
    return successResponse({ message: 'O\'chirildi' });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Delete independent work error:', error);
    return errorResponse('Internal server error', 500);
  }
}
