import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(request);
    const { id } = await params;

    await prisma.notification.updateMany({
      where: { id, userId: user.userId },
      data: { isRead: true },
    });

    return successResponse({ message: 'Notification marked as read' });
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return errorResponse('Unauthorized', 401);
    }
    console.error('Mark read error:', error);
    return errorResponse('Internal server error', 500);
  }
}
