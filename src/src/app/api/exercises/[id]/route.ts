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

    const exercise = await prisma.exercise.findUnique({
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

    if (!exercise) {
      return errorResponse('Exercise not found', 404);
    }

    // Parse JSON options to array
    if (exercise.questions) {
      exercise.questions = exercise.questions.map((q: any) => ({
        ...q,
        options: q.options ? JSON.parse(q.options) : [],
      }));
    }

    return successResponse(exercise);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return errorResponse('Unauthorized', 401);
    }
    console.error('Get exercise error:', error);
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
          exerciseId: id,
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
      const allQ = await prisma.question.findMany({ where: { exerciseId: id } });
      const total = allQ.reduce((s, qq) => s + qq.points, 0);
      await prisma.exercise.update({ where: { id }, data: { totalPoints: total } });
      return successResponse(question);
    }

    // Delete a question
    if (body.deleteQuestion) {
      await prisma.question.delete({ where: { id: body.deleteQuestion } });
      const allQ = await prisma.question.findMany({ where: { exerciseId: id } });
      const total = allQ.reduce((s, q) => s + q.points, 0);
      await prisma.exercise.update({ where: { id }, data: { totalPoints: total } });
      return successResponse({ deleted: true });
    }

    // Regular exercise field update
    const exercise = await prisma.exercise.update({
      where: { id },
      data: {
        title: body.title,
        content: body.content,
        // Using content as description equivalent if needed
      },
    });

    return successResponse(exercise);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Update exercise error:', error);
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

    await prisma.exercise.delete({ where: { id } });
    return successResponse({ message: 'Exercise deleted successfully' });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Delete exercise error:', error);
    return errorResponse('Internal server error', 500);
  }
}
