import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  try {
    await requireAuth(request);
    const { searchParams } = new URL(request.url);
    const groupId = searchParams.get('groupId');

    if (!groupId) {
      return errorResponse('Group ID is required', 400);
    }

    const students = await prisma.studentProfile.findMany({
      where: { groupId },
      include: {
        user: { select: { id: true, name: true, avatar: true, username: true } },
      },
      orderBy: { stars: 'desc' },
      take: 50,
    });

    const ranking = students.map((s, index) => ({
      position: index + 1,
      studentId: s.id,
      userId: s.user.id,
      name: s.user.name,
      username: s.user.username,
      avatar: s.user.avatar,
      stars: s.stars,
      streak: s.streak,
    }));

    return successResponse(ranking);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return errorResponse('Unauthorized', 401);
    }
    console.error('Get ranking error:', error);
    return errorResponse('Internal server error', 500);
  }
}
