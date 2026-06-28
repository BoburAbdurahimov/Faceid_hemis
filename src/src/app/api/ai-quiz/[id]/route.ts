import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(request);
    const { id } = await params;

    const quiz = await prisma.aiDailyQuiz.findUnique({
      where: { id },
      include: {
        subject: { select: { name: true, color: true } },
        group: { select: { name: true } },
        questions: {
          orderBy: { order: 'asc' },
          ...(user.role === 'STUDENT'
            ? {
                select: {
                  id: true,
                  type: true,
                  content: true,
                  options: true,
                  points: true,
                  order: true,
                  // Don't expose correctAnswer and bookReference before submission
                },
              }
            : {}),
        },
        _count: { select: { submissions: true } },
      },
    });

    if (!quiz) {
      return errorResponse('Quiz topilmadi', 404);
    }

    // Parse JSON options for each question
    const quizData = {
      ...quiz,
      questions: quiz.questions.map((q: any) => ({
        ...q,
        options: q.options ? JSON.parse(q.options) : [],
      })),
    };

    // Check if student already submitted
    if (user.role === 'STUDENT') {
      const studentProfile = await prisma.studentProfile.findUnique({
        where: { userId: user.userId },
        select: { id: true },
      });

      if (studentProfile) {
        const existingSubmission = await prisma.aiQuizSubmission.findFirst({
          where: {
            quizId: id,
            studentId: studentProfile.id,
          },
          include: {
            answers: {
              include: {
                question: {
                  select: {
                    id: true,
                    content: true,
                    options: true,
                    correctAnswer: true,
                    bookReference: true,
                    weakTopicTag: true,
                    material: { select: { title: true } },
                  },
                },
              },
            },
          },
        });

        if (existingSubmission) {
          // Return submission results with book references
          return successResponse({
            ...quizData,
            alreadySubmitted: true,
            submission: {
              ...existingSubmission,
              answers: existingSubmission.answers.map(a => ({
                ...a,
                question: {
                  ...a.question,
                  options: a.question.options ? JSON.parse(a.question.options) : [],
                },
              })),
            },
          });
        }
      }
    }

    return successResponse(quizData);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return errorResponse('Unauthorized', 401);
    }
    console.error('Get AI quiz error:', error);
    return errorResponse('Internal server error', 500);
  }
}
