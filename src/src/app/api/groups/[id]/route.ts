import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(request);
    const { id } = await params;

    const group = await prisma.group.findUnique({
      where: { id },
      include: {
        students: {
          include: {
            user: { select: { id: true, name: true, avatar: true, username: true } },
          },
          orderBy: { stars: 'desc' },
        },
        groupTeachers: {
          include: {
            teacher: { include: { user: { select: { id: true, name: true, avatar: true, email: true } } } },
            subject: true,
          },
        },
        _count: {
          select: { students: true, exams: true, materials: true, exercises: true },
        },
      },
    });

    if (!group) {
      return errorResponse('Group not found', 404);
    }

    return successResponse(group);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return errorResponse('Unauthorized', 401);
    }
    console.error('Get group error:', error);
    return errorResponse('Internal server error', 500);
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(request, ['ADMIN']);
    const { id } = await params;
    const body = await request.json();
    const { name, description } = body;

    const group = await prisma.group.update({
      where: { id },
      data: { name, description },
    });

    return successResponse(group);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Update group error:', error);
    return errorResponse('Internal server error', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(request, ['ADMIN']);
    const { id } = await params;

    await prisma.group.delete({ where: { id } });
    return successResponse({ message: 'Group deleted successfully' });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Delete group error:', error);
    return errorResponse('Internal server error', 500);
  }
}
