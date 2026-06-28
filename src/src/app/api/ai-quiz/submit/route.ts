import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request, ['STUDENT']);
    const body = await request.json();
    const { quizId, answers } = body;

    if (!quizId || !answers || !Array.isArray(answers)) {
      return errorResponse('Quiz ID va javoblar kerak', 400);
    }

    const studentProfile = await prisma.studentProfile.findUnique({
      where: { userId: user.userId },
    });

    if (!studentProfile) {
      return errorResponse('Talaba profili topilmadi', 404);
    }

    // Check if already submitted
    const existing = await prisma.aiQuizSubmission.findFirst({
      where: { quizId, studentId: studentProfile.id },
    });

    if (existing) {
      return errorResponse('Siz bu quizni allaqachon topshirgansiz', 400);
    }

    // Get quiz with questions
    const quiz = await prisma.aiDailyQuiz.findUnique({
      where: { id: quizId },
      include: {
        questions: true,
        subject: { select: { name: true } },
      },
    });

    if (!quiz) {
      return errorResponse('Quiz topilmadi', 404);
    }

    // Auto-grade
    let totalScore = 0;
    const totalPoints = quiz.questions.reduce((sum, q) => sum + q.points, 0);
    const processedAnswers: Array<{
      questionId: string;
      answer: string;
      isCorrect: boolean;
      points: number;
    }> = [];

    // Track which topics the student got wrong
    const wrongTopics: Record<string, number> = {};

    for (const ans of answers) {
      const question = quiz.questions.find(q => q.id === ans.questionId);
      if (!question) continue;

      const isCorrect = ans.answer === question.correctAnswer;
      const points = isCorrect ? question.points : 0;
      if (isCorrect) totalScore += question.points;

      if (!isCorrect && question.weakTopicTag) {
        wrongTopics[question.weakTopicTag] = (wrongTopics[question.weakTopicTag] || 0) + 1;
      }

      processedAnswers.push({
        questionId: question.id,
        answer: ans.answer || '',
        isCorrect,
        points,
      });
    }

    // Save submission
    const submission = await prisma.aiQuizSubmission.create({
      data: {
        quizId,
        studentId: studentProfile.id,
        score: totalScore,
        totalPoints,
        answers: {
          create: processedAnswers,
        },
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

    // Update student's weakness tracking
    if (Object.keys(wrongTopics).length > 0) {
      let existingWeakTopics: Record<string, number> = {};
      if (studentProfile.weakTopics) {
        try {
          existingWeakTopics = JSON.parse(studentProfile.weakTopics);
        } catch { /* ignore */ }
      }

      for (const [topic, count] of Object.entries(wrongTopics)) {
        existingWeakTopics[topic] = (existingWeakTopics[topic] || 0) + count;
      }

      await prisma.studentProfile.update({
        where: { id: studentProfile.id },
        data: { weakTopics: JSON.stringify(existingWeakTopics) },
      });
    }

    // Award stars for completing an AI quiz
    await prisma.studentProfile.update({
      where: { id: studentProfile.id },
      data: { stars: { increment: 3 } },
    });

    // Format results with book references
    const results = submission.answers.map(a => ({
      questionId: a.questionId,
      yourAnswer: a.answer,
      correctAnswer: a.question.correctAnswer,
      isCorrect: a.isCorrect,
      points: a.points,
      questionContent: a.question.content,
      options: a.question.options ? JSON.parse(a.question.options) : [],
      bookReference: a.question.bookReference,
      materialTitle: a.question.material?.title || '',
      weakTopicTag: a.question.weakTopicTag,
    }));

    return successResponse({
      submissionId: submission.id,
      score: totalScore,
      totalPoints,
      percentage: Math.round((totalScore / totalPoints) * 100),
      results,
    }, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Submit AI quiz error:', error);
    return errorResponse('Internal server error', 500);
  }
}
