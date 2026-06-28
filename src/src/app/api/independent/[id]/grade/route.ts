import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

/**
 * PATCH /api/independent/[id]/grade
 * Teacher grades a student's independent work submission.
 * Body: { studentId, grade, feedback }
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(request, ['TEACHER']);
    const { id: workId } = await params;
    const body = await request.json();
    const { studentId, grade, feedback } = body;

    if (!studentId || grade === undefined || grade === null) {
      return errorResponse('studentId va grade talab qilinadi', 400);
    }

    const submission = await prisma.independentSubmission.findUnique({
      where: { workId_studentId: { workId, studentId } },
    });
    if (!submission) return errorResponse('Topshiriq topilmadi', 404);

    const updated = await prisma.independentSubmission.update({
      where: { id: submission.id },
      data: {
        grade: parseFloat(grade),
        feedback: feedback || null,
        status: 'GRADED',
      },
    });

    // Notify student
    try {
      const profile = await prisma.studentProfile.findUnique({
        where: { id: studentId },
        select: { userId: true },
      });
      const work = await prisma.independentWork.findUnique({ where: { id: workId }, select: { title: true } });
      if (profile) {
        await prisma.notification.create({
          data: {
            userId: profile.userId,
            type: 'GRADE',
            title: 'Mustaqil ish baholandi',
            content: `"${work?.title}" — ${grade} ball`,
            link: `/dashboard/independent/${workId}`,
          },
        });
      }
    } catch (e) { console.error('Notification error:', e); }

    return successResponse(updated);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Grade independent work error:', error);
    return errorResponse('Internal server error', 500);
  }
}
