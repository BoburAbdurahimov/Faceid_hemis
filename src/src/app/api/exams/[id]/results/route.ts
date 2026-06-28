import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(request, ['TEACHER']);
    const { id } = await params;

    // Verify exam exists
    const exam = await prisma.exam.findUnique({
      where: { id },
      select: { id: true, title: true, totalPoints: true, type: true },
    });

    if (!exam) {
      return errorResponse('Exam not found', 404);
    }

    // Get all submissions with student info, flagged status, and violations
    const submissions = await prisma.submission.findMany({
      where: { examId: id },
      include: {
        student: {
          include: {
            user: {
              select: { name: true, email: true, username: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const data = submissions.map((s) => ({
      id: s.id,
      studentName: s.student.user.name,
      studentEmail: s.student.user.email || s.student.user.username,
      score: s.score,
      totalPoints: s.totalPoints,
      status: s.status,
      flagged: s.flagged,
      violations: s.violations ? JSON.parse(s.violations) : [],
      submittedAt: s.submittedAt,
      attemptNumber: s.attemptNumber,
    }));

    return successResponse({ exam, submissions: data });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Get exam results error:', error);
    return errorResponse('Internal server error', 500);
  }
}
