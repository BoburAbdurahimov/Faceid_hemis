import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth, verifyTeacherAccess } from '@/lib/auth';
import { successResponse, errorResponse, paginatedResponse, getPaginationParams } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const { searchParams } = new URL(request.url);
    const { page, limit, skip } = getPaginationParams(searchParams);
    const groupId = searchParams.get('groupId');

    const where: Record<string, unknown> = {};
    if (groupId) where.groupId = groupId;

    if (user.role === 'STUDENT') {
      const studentProfile = await prisma.studentProfile.findUnique({
        where: { userId: user.userId },
      });
      if (studentProfile?.groupId) {
        where.groupId = studentProfile.groupId;
      } else {
        return successResponse([]);
      }
    }

    const [exercises, total] = await Promise.all([
      prisma.exercise.findMany({
        where,
        include: {
          subject: true,
          group: { select: { name: true } },
          _count: { select: { submissions: true } },
        },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.exercise.count({ where }),
    ]);

    return paginatedResponse(exercises, total, page, limit);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return errorResponse('Unauthorized', 401);
    }
    console.error('Get exercises error:', error);
    return errorResponse('Internal server error', 500);
  }
}

  export async function POST(request: NextRequest) {
    try {
      const user = await requireAuth(request, ['TEACHER']);
      const body = await request.json();
      const { title, content, fileUrl, type, groupId, subjectId, dueDate } = body;
  
      if (!title || !groupId || !subjectId) {
        return errorResponse('Title, group, and subject are required', 400);
      }

      // Verify teacher is assigned to this group+subject
      if (user.role === 'TEACHER') {
        const hasAccess = await verifyTeacherAccess(user.userId, groupId, subjectId);
        if (!hasAccess) {
          return errorResponse('Siz bu guruh va fanga biriktirilmagansiz', 403);
        }
      }
  
      const exercise = await prisma.exercise.create({
        data: {
          title,
          content,
          fileUrl,
          type: type || 'TEXT',
          groupId,
          subjectId,
          createdBy: user.userId,
          dueDate: dueDate ? new Date(dueDate) : null,
          gradingDeadline: dueDate 
            ? new Date(new Date(dueDate).getTime() + 7 * 24 * 60 * 60 * 1000) 
            : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
        include: {
          subject: true,
          group: { select: { name: true } },
        },
      });

    return successResponse(exercise, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Create exercise error:', error);
    return errorResponse('Internal server error', 500);
  }
}
