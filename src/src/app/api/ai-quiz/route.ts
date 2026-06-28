import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const { searchParams } = new URL(request.url);
    const groupId = searchParams.get('groupId');
    const subjectId = searchParams.get('subjectId');

    const where: Record<string, unknown> = {
      status: 'ACTIVE',
    };

    // Students only see quizzes for their group
    if (user.role === 'STUDENT') {
      const studentProfile = await prisma.studentProfile.findUnique({
        where: { userId: user.userId },
      });
      if (studentProfile?.groupId) {
        where.groupId = studentProfile.groupId;
      } else {
        return successResponse([]);
      }
    } else {
      // Teachers can filter by group/subject
      if (groupId) where.groupId = groupId;
      if (subjectId) where.subjectId = subjectId;
    }

    const quizzes = await prisma.aiDailyQuiz.findMany({
      where,
      include: {
        subject: { select: { name: true, color: true } },
        group: { select: { name: true } },
        _count: { select: { questions: true, submissions: true } },
      },
      orderBy: { date: 'desc' },
      take: 20,
    });

    // If student, check which quizzes they've completed
    if (user.role === 'STUDENT') {
      const studentProfile = await prisma.studentProfile.findUnique({
        where: { userId: user.userId },
        select: { id: true },
      });

      if (studentProfile) {
        const submissions = await prisma.aiQuizSubmission.findMany({
          where: {
            studentId: studentProfile.id,
            quizId: { in: quizzes.map(q => q.id) },
          },
          select: { quizId: true, score: true, totalPoints: true },
        });

        const submissionMap = new Map(submissions.map(s => [s.quizId, s]));

        const enriched = quizzes.map(quiz => ({
          ...quiz,
          completed: submissionMap.has(quiz.id),
          myScore: submissionMap.get(quiz.id)?.score || null,
          myTotalPoints: submissionMap.get(quiz.id)?.totalPoints || null,
        }));

        return successResponse(enriched);
      }
    }

    return successResponse(quizzes);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return errorResponse('Unauthorized', 401);
    }
    console.error('Get AI quizzes error:', error);
    return errorResponse('Internal server error', 500);
  }
}
