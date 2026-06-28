import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  try {
    await requireAuth(request);

    const subjects = await prisma.subject.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { materials: true, exams: true } },
      },
    });

    return successResponse(subjects);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return errorResponse('Unauthorized', 401);
    }
    console.error('Get subjects error:', error);
    return errorResponse('Internal server error', 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAuth(request, ['TEACHER']);
    const body = await request.json();
    const { name, code, color, icon } = body;

    if (!name || !code) {
      return errorResponse('Name and code are required', 400);
    }

    const subject = await prisma.subject.create({
      data: { name, code, color: color || '#6366f1', icon },
    });

    return successResponse(subject, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Create subject error:', error);
    return errorResponse('Internal server error', 500);
  }
}
