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

    const exam = await prisma.exam.findUnique({
      where: { id },
      include: {
        questions: {
          orderBy: { order: 'asc' },
          ...(user.role === 'STUDENT'
            ? { select: { id: true, type: true, content: true, options: true, points: true, order: true, createdAt: true } }
            : {}),
        },
        subject: true,
        group: { select: { name: true } },
        _count: { select: { submissions: true } },
      },
    });

    if (!exam) {
      return errorResponse('Exam not found', 404);
    }

    // For students, check if exam is accessible
    if (user.role === 'STUDENT') {
      const now = new Date();
      if (!exam.isPublished || now < exam.startTime) {
        return errorResponse('Exam is not available yet', 403);
      }
    }

    // Parse JSON options to array
    if (exam.questions) {
      exam.questions = exam.questions.map((q: any) => ({
        ...q,
        options: q.options ? JSON.parse(q.options) : [],
      }));
    }

    // For teachers, include flagged submission count
    let flaggedCount = 0;
    if (user.role === 'TEACHER') {
      flaggedCount = await prisma.submission.count({
        where: { examId: id, flagged: true },
      });
    }

    return successResponse({ ...exam, flaggedCount });
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return errorResponse('Unauthorized', 401);
    }
    console.error('Get exam error:', error);
    return errorResponse('Internal server error', 500);
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(request, ['TEACHER']);
    const { id } = await params;
    const body = await request.json();

    // Add a new question
    if (body.addQuestion) {
      const q = body.addQuestion;
      const question = await prisma.question.create({
        data: {
          examId: id,
          type: q.type,
          content: q.content,
          options: q.options ? JSON.stringify(q.options) : null,
          correctAnswer: q.correctAnswer || null,
          points: q.points || 10,
          order: q.order || 0,
          fileUrl: q.fileUrl || null,
          fileName: q.fileName || null,
        },
      });
      // Recalculate totalPoints
      const allQ = await prisma.question.findMany({ where: { examId: id } });
      const total = allQ.reduce((s, qq) => s + qq.points, 0);
      await prisma.exam.update({ where: { id }, data: { totalPoints: total } });
      return successResponse(question);
    }

    // Bulk-add questions (CSV/template import)
    if (Array.isArray(body.addQuestions)) {
      const VALID_TYPES = ['MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER'];
      const incoming = (body.addQuestions as Array<Record<string, unknown>>).filter(
        (q) => q && typeof q.content === 'string' && q.content.trim() && VALID_TYPES.includes(q.type as string)
      );
      if (incoming.length === 0) {
        return errorResponse('Import qilish uchun yaroqli savol topilmadi', 400);
      }
      const startOrder = await prisma.question.count({ where: { examId: id } });
      await prisma.question.createMany({
        data: incoming.map((q, i) => ({
          examId: id,
          type: q.type as 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'SHORT_ANSWER',
          content: String(q.content),
          options: Array.isArray(q.options) && q.options.length ? JSON.stringify(q.options) : null,
          correctAnswer: q.correctAnswer ? String(q.correctAnswer) : null,
          points: Number(q.points) > 0 ? Number(q.points) : 10,
          order: startOrder + i,
        })),
      });
      const allQ = await prisma.question.findMany({ where: { examId: id } });
      const total = allQ.reduce((s, qq) => s + qq.points, 0);
      await prisma.exam.update({ where: { id }, data: { totalPoints: total } });
      return successResponse({ count: incoming.length });
    }

    // Delete a question
    if (body.deleteQuestion) {
      await prisma.question.delete({ where: { id: body.deleteQuestion } });
      const allQ = await prisma.question.findMany({ where: { examId: id } });
      const total = allQ.reduce((s, q) => s + q.points, 0);
      await prisma.exam.update({ where: { id }, data: { totalPoints: total } });
      return successResponse({ deleted: true });
    }

    // Regular exam field update
    const exam = await prisma.exam.update({
      where: { id },
      data: {
        title: body.title,
        description: body.description,
        startTime: body.startTime ? new Date(body.startTime) : undefined,
        endTime: body.endTime ? new Date(body.endTime) : undefined,
        duration: body.duration,
        attemptLimit: body.attemptLimit,
        totalPoints: body.totalPoints,
        isPublished: body.isPublished,
      },
    });

    return successResponse(exam);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Update exam error:', error);
    return errorResponse('Internal server error', 500);
  }
}


export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(request, ['TEACHER']);
    const { id } = await params;

    await prisma.exam.delete({ where: { id } });
    return successResponse({ message: 'Exam deleted successfully' });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Delete exam error:', error);
    return errorResponse('Internal server error', 500);
  }
}
