import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request, ['STUDENT']);
    const body = await request.json();
    const { examId, answers, flagged, violations } = body;

    if (!examId || !answers) {
      return errorResponse('Exam ID and answers are required', 400);
    }

    const studentProfile = await prisma.studentProfile.findUnique({
      where: { userId: user.userId },
    });

    if (!studentProfile) {
      return errorResponse('Student profile not found', 404);
    }

    const exam = await prisma.exam.findUnique({
      where: { id: examId },
      include: { questions: true },
    });

    if (!exam) {
      return errorResponse('Exam not found', 404);
    }

    // Authorization: a student may only submit to exams for their own group.
    if (!studentProfile.groupId || studentProfile.groupId !== exam.groupId) {
      return errorResponse('You are not enrolled in this exam\'s group', 403);
    }

    // Only published exams can be submitted.
    if (!exam.isPublished) {
      return errorResponse('Exam is not available', 403);
    }

    // Check time constraints
    const now = new Date();
    if (now > exam.endTime) {
      return errorResponse('Exam time has ended', 400);
    }

    // Check attempt limit
    const existingSubmissions = await prisma.submission.count({
      where: { studentId: studentProfile.id, examId, status: { not: 'in_progress' } },
    });

    if (existingSubmissions >= exam.attemptLimit) {
      return errorResponse('Attempt limit exceeded', 400);
    }

    // Auto-grade for TEST type
    let totalScore = 0;
    const processedAnswers = [];

    for (const answer of answers) {
      const question = exam.questions.find((q) => q.id === answer.questionId);
      if (!question) continue;

      let isCorrect: boolean | null = null;
      let points: number | null = null;

      if (exam.type === 'TEST' && question.correctAnswer) {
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

    let submission = await prisma.submission.findFirst({
      where: {
        studentId: studentProfile.id,
        examId,
        status: 'in_progress',
      },
    });

    let existingViolations = [];
    if (submission && submission.violations) {
      try {
        existingViolations = JSON.parse(submission.violations);
      } catch (e) {}
    }

    const violationMap = new Map();
    existingViolations.forEach((v: any) => violationMap.set(v.timestamp, v));
    if (violations && Array.isArray(violations)) {
      violations.forEach((v: any) => violationMap.set(v.timestamp, v));
    }

    const mergedViolations = Array.from(violationMap.values());
    const finalFlagged = flagged || mergedViolations.length >= 3 || (submission ? submission.flagged : false);

    const submissionData = {
      score: exam.type === 'TEST' ? totalScore : null,
      totalPoints: exam.totalPoints,
      status: exam.type === 'TEST' ? 'GRADED' : 'SUBMITTED',
      submittedAt: now,
      flagged: finalFlagged,
      violations: mergedViolations.length > 0 ? JSON.stringify(mergedViolations) : null,
    };

    if (submission) {
      submission = await prisma.submission.update({
        where: { id: submission.id },
        data: {
          ...submissionData,
          answers: {
            create: processedAnswers,
          },
        },
        include: {
          answers: { include: { question: true } },
        },
      });
    } else {
      submission = await prisma.submission.create({
        data: {
          studentId: studentProfile.id,
          examId,
          attemptNumber: existingSubmissions + 1,
          ...submissionData,
          answers: {
            create: processedAnswers,
          },
        },
        include: {
          answers: { include: { question: true } },
        },
      });
    }

    // Award stars for exam completion
    await prisma.studentProfile.update({
      where: { id: studentProfile.id },
      data: { stars: { increment: exam.type === 'TEST' ? 3 : 5 } },
    });

    // Notify group teachers if this is a WRITING exam that needs manual grading
    if (exam.type === 'WRITING') {
      try {
        const studentUser = await prisma.user.findUnique({ where: { id: user.userId }, select: { name: true } });
        const groupTeachers = await prisma.groupTeacher.findMany({
          where: { groupId: exam.groupId },
          include: { teacher: { select: { userId: true } } },
        });
        const teacherUserIds = [...new Set(groupTeachers.map(gt => gt.teacher.userId))];
        if (teacherUserIds.length > 0) {
          await prisma.notification.createMany({
            data: teacherUserIds.map(uid => ({
              userId: uid,
              type: 'GRADE' as const,
              title: 'Yangi imtihon tekshirish uchun',
              content: `${studentUser?.name || 'Talaba'} "${exam.title}" imtihonini topshirdi — tekshirish kerak`,
              link: `/dashboard/exams/${examId}/results`,
            })),
          });
        }
      } catch (e) { console.error('Notification error:', e); }
    }

    const score = exam.type === 'TEST' ? totalScore : 0;
    const passed = exam.type === 'TEST' ? (score / exam.totalPoints) >= 0.6 : false;

    return successResponse({ 
      id: submission.id, 
      score,
      totalPoints: exam.totalPoints,
      passed,
      type: exam.type,
    }, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Submit exam error:', error);
    return errorResponse('Internal server error', 500);
  }
}

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request, ['STUDENT']);
    const studentProfile = await prisma.studentProfile.findUnique({
      where: { userId: user.userId },
    });
    if (!studentProfile) return errorResponse('Student not found', 404);

    const submissions = await prisma.submission.findMany({
      where: { studentId: studentProfile.id },
      include: {
        exam: {
          select: {
            title: true,
            totalPoints: true,
            type: true,
            subject: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return successResponse(submissions);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return errorResponse('Unauthorized', 401);
    }
    return errorResponse('Internal server error', 500);
  }
}
