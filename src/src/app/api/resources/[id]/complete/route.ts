import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

/**
 * POST /api/resources/[id]/complete
 * Mark a resource (material) as completed by the student.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(request, ['STUDENT']);
    const { id: materialId } = await params;

    const profile = await prisma.studentProfile.findUnique({
      where: { userId: user.userId },
    });
    if (!profile) return errorResponse('Profil topilmadi', 404);

    const material = await prisma.material.findUnique({ where: { id: materialId } });
    if (!material) return errorResponse('Resurs topilmadi', 404);

    await prisma.resourceProgress.upsert({
      where: {
        studentId_materialId: { studentId: profile.id, materialId },
      },
      update: { completed: true, completedAt: new Date() },
      create: {
        studentId: profile.id,
        materialId,
        completed: true,
        completedAt: new Date(),
      },
    });

    return successResponse({ message: 'Resurs o\'zlashtirildi' });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Complete resource error:', error);
    return errorResponse('Internal server error', 500);
  }
}
