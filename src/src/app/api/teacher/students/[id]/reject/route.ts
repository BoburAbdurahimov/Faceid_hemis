import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

/**
 * PATCH /api/teacher/students/[id]/reject
 * Teacher rejects a pending student.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const teacher = await requireAuth(request, ['TEACHER']);
    const { id } = await params;

    const student = await prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, status: true, name: true },
    });

    if (!student || student.role !== 'STUDENT') {
      return errorResponse('Student not found', 404);
    }

    if (student.status === 'REJECTED') {
      return errorResponse('Student is already rejected', 400);
    }

    await prisma.user.update({
      where: { id },
      data: {
        status: 'REJECTED',
      },
    });

    // Log activity
    await prisma.activityLog.create({
      data: {
        userId: teacher.userId,
        action: 'STUDENT_REJECTED',
        details: `Teacher rejected student: ${student.name} (${id})`,
      },
    });

    return successResponse({ message: 'Student rejected' });
  } catch (error) {
    if (error instanceof Error && (error.message === 'Unauthorized' || error.message === 'Forbidden')) {
      return errorResponse(error.message, error.message === 'Unauthorized' ? 401 : 403);
    }
    console.error('Reject student error:', error);
    return errorResponse('Internal server error', 500);
  }
}
