import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request, ['STUDENT']);
    const body = await request.json();
    const { exerciseId, content, fileUrl, answers } = body;

    if (!exerciseId) {
      return errorResponse('Exercise ID is required', 400);
    }

    const studentProfile = await prisma.studentProfile.findUnique({
      where: { userId: user.userId },
    });

    if (!studentProfile) {
      return errorResponse('Student profile not found', 404);
    }

    const exercise = await prisma.exercise.findUnique({
      where: { id: exerciseId },
      include: { questions: true },
    });

    if (!exercise) {
      return errorResponse('Exercise not found', 404);
    }

    // Authorization: a student may only submit exercises for their own group.
    if (!studentProfile.groupId || studentProfile.groupId !== exercise.groupId) {
      return errorResponse('You are not enrolled in this exercise\'s group', 403);
    }

    // One submission per exercise — also prevents farming stars by resubmitting.
    const existingSubmission = await prisma.exerciseSubmission.findFirst({
      where: { exerciseId, studentId: studentProfile.id },
    });
    if (existingSubmission) {
      return errorResponse('Siz bu mashqni allaqachon topshirgansiz', 400);
    }

    const now = new Date();
    if (exercise.dueDate && now > exercise.dueDate) {
      return errorResponse('Exercise deadline has passed', 400);
    }

    // Auto-grade for TEST type
    let totalScore = 0;
    const processedAnswers = [];

    if ((exercise.type === 'TEST' || exercise.type === 'WRITING') && answers) {
      for (const answer of answers) {
        const question = exercise.questions.find((q) => q.id === answer.questionId);
        if (!question) continue;

        let isCorrect: boolean | null = null;
        let points: number | null = null;

        if (exercise.type === 'TEST' && question.correctAnswer) {
          isCorrect = answer.answer === question.correctAnswer;
          points = isCorrect ? question.points : 0;
          if (isCorrect) totalScore += question.points;
        }

        processedAnswers.push({
          questionId: answer.questionId,
          answer: answer.answer || null,
          fileUrl: answer.fileUrl || null,
          isCorrect,
          points,
        });
      }
    }

    let status = 'SUBMITTED';
    if (exercise.type === 'TEST') status = 'GRADED';

    const submission = await prisma.exerciseSubmission.create({
      data: {
        studentId: studentProfile.id,
        exerciseId,
        content: content || null,
        fileUrl: fileUrl || null,
        status,
        grade: exercise.type === 'TEST' ? totalScore : null,
        answers: processedAnswers.length > 0 ? {
          create: processedAnswers,
        } : undefined,
      },
    });

    // Award stars for completing an exercise
    await prisma.studentProfile.update({
      where: { id: studentProfile.id },
      data: { stars: { increment: exercise.type === 'TEST' ? 2 : 5 } },
    });

    // Notify group teachers if this needs manual grading (WRITING type)
    if (exercise.type !== 'TEST') {
      try {
        const studentUser = await prisma.user.findUnique({ where: { id: user.userId }, select: { name: true } });
        const groupTeachers = await prisma.groupTeacher.findMany({
          where: { groupId: exercise.groupId },
          include: { teacher: { select: { userId: true } } },
        });
        const teacherUserIds = [...new Set(groupTeachers.map(gt => gt.teacher.userId))];
        if (teacherUserIds.length > 0) {
          await prisma.notification.createMany({
            data: teacherUserIds.map(uid => ({
              userId: uid,
              type: 'GRADE' as const,
              title: 'Yangi topshiriq baholash uchun',
              content: `${studentUser?.name || 'Talaba'} "${exercise.title}" mashqini topshirdi — baholash kerak`,
              link: `/dashboard/exercises/${exerciseId}`,
            })),
          });
        }
      } catch (e) { console.error('Notification error:', e); }
    }

    return successResponse({ 
      id: submission.id, 
      score: exercise.type === 'TEST' ? totalScore : null,
      type: exercise.type,
    }, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Submit exercise error:', error);
    return errorResponse('Internal server error', 500);
  }
}
