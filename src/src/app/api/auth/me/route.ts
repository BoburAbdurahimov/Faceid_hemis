import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { authenticateRequest } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  try {
    const payload = await authenticateRequest(request);
    if (!payload) {
      return errorResponse('Unauthorized', 401);
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      include: {
        studentProfile: {
          include: { group: true },
        },
        teacherProfile: true,
      },
    });

    if (!user) {
      return errorResponse('User not found', 404);
    }

    const { password: _, ...userWithoutPassword } = user;
    return successResponse(userWithoutPassword);
  } catch (error) {
    console.error('Get user error:', error);
    return errorResponse('Internal server error', 500);
  }
}
