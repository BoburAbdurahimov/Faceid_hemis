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

    const material = await prisma.material.findUnique({
      where: { id },
      include: {
        subject: true,
        group: { select: { name: true } },
      },
    });

    if (!material) {
      return errorResponse('Material not found', 404);
    }

    return successResponse(material);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return errorResponse('Unauthorized', 401);
    }
    console.error('Get material error:', error);
    return errorResponse('Internal server error', 500);
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(request, ['TEACHER', 'ADMIN']);
    const { id } = await params;
    const body = await request.json();
    const { title, description } = body;

    const material = await prisma.material.update({
      where: { id },
      data: { title, description },
      include: {
        subject: true,
        group: { select: { name: true } },
      },
    });

    return successResponse(material);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Update material error:', error);
    return errorResponse('Internal server error', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(request, ['TEACHER', 'ADMIN']);
    const { id } = await params;

    await prisma.material.delete({ where: { id } });
    return successResponse({ message: 'Material deleted successfully' });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Delete material error:', error);
    return errorResponse('Internal server error', 500);
  }
}
