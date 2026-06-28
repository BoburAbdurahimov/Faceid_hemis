import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

/**
 * PATCH /api/teacher/students/[id]/group
 * Assign or move a student to a group.
 * Body: { groupId: string }
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(request, ['TEACHER']);
    const { id: studentUserId } = await params;
    const body = await request.json();
    const { groupId } = body;

    if (!groupId) {
      return errorResponse('Guruh IDsi talab qilinadi', 400);
    }

    // Verify group exists
    const group = await prisma.group.findUnique({ where: { id: groupId } });
    if (!group) {
      return errorResponse('Guruh topilmadi', 404);
    }

    // Get student profile
    const profile = await prisma.studentProfile.findUnique({
      where: { userId: studentUserId },
    });
    if (!profile) {
      return errorResponse('Talaba profili topilmadi', 404);
    }

    // Update group assignment
    await prisma.studentProfile.update({
      where: { id: profile.id },
      data: { groupId },
    });

    return successResponse({ message: `Talaba "${group.name}" guruhiga tayinlandi` });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Assign group error:', error);
    return errorResponse('Internal server error', 500);
  }
}

/**
 * DELETE /api/teacher/students/[id]/group
 * Remove a student from their current group.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(request, ['TEACHER']);
    const { id: studentUserId } = await params;

    const profile = await prisma.studentProfile.findUnique({
      where: { userId: studentUserId },
    });
    if (!profile) {
      return errorResponse('Talaba profili topilmadi', 404);
    }

    await prisma.studentProfile.update({
      where: { id: profile.id },
      data: { groupId: null },
    });

    return successResponse({ message: 'Talaba guruhdan chiqarildi' });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Remove from group error:', error);
    return errorResponse('Internal server error', 500);
  }
}
