import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

/**
 * PATCH /api/teacher/students/[id]/approve
 * Teacher approves a pending student.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Teachers manage their students' approval (ADMIN passes any requireAuth check).
    const approver = await requireAuth(request, ['TEACHER']);
    const { id } = await params;

    const student = await prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, status: true, name: true },
    });

    if (!student || student.role !== 'STUDENT') {
      return errorResponse('Student not found', 404);
    }

    if (student.status === 'VERIFIED') {
      return errorResponse('Student is already verified', 400);
    }

    await prisma.user.update({
      where: { id },
      data: {
        status: 'VERIFIED',
        approvedBy: approver.userId,
        approvedAt: new Date(),
      },
    });

    // Log activity
    await prisma.activityLog.create({
      data: {
        userId: approver.userId,
        action: 'STUDENT_APPROVED',
        details: `Approved student: ${student.name} (${id})`,
      },
    });

    return successResponse({ message: 'Student approved successfully' });
  } catch (error) {
    if (error instanceof Error && (error.message === 'Unauthorized' || error.message === 'Forbidden')) {
      return errorResponse(error.message, error.message === 'Unauthorized' ? 401 : 403);
    }
    console.error('Approve student error:', error);
    return errorResponse('Internal server error', 500);
  }
}
