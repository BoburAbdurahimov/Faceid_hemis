import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

/**
 * DELETE /api/teacher/students/[id]
 * Permanently delete a student from the system. Teacher-only.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(request, ['ADMIN']);
    const { id } = await params;

    // Verify the user exists and is a student
    const student = await prisma.user.findUnique({
      where: { id },
      select: { role: true },
    });

    if (!student) {
      return errorResponse('Talaba topilmadi', 404);
    }
    if (student.role !== 'STUDENT') {
      return errorResponse('Faqat talaba o\'chirilishi mumkin', 400);
    }

    // Cascade delete handles profiles, submissions, etc.
    await prisma.user.delete({ where: { id } });

    return successResponse({ message: 'Talaba muvaffaqiyatli o\'chirildi' });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Delete student error:', error);
    return errorResponse('Internal server error', 500);
  }
}
