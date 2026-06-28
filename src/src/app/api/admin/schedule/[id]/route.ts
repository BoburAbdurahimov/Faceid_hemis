import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

// DELETE /api/admin/schedule/[id]
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAuth(request, ['ADMIN']);
    const { id } = await params;
    
    await prisma.schedule.delete({ where: { id } });
    return successResponse({ message: 'Dars jadvalidan o\'chirildi' });
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
    console.error('Delete schedule error:', error);
    return errorResponse('Internal server error', 500);
  }
}
