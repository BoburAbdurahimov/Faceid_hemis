import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse, paginatedResponse, getPaginationParams } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const { searchParams } = new URL(request.url);
    const { page, limit, skip } = getPaginationParams(searchParams);
    const search = searchParams.get('search') || '';

    let where = {};
    
    if (user.role === 'ADMIN') {
      where = search ? { name: { contains: search, mode: 'insensitive' as const } } : {};
    } else if (user.role === 'TEACHER') {
      const teacherProfile = await prisma.teacherProfile.findUnique({
        where: { userId: user.userId },
      });
      if (teacherProfile) {
        where = {
          groupTeachers: { some: { teacherId: teacherProfile.id } },
          ...(search ? { name: { contains: search, mode: 'insensitive' as const } } : {}),
        };
      }
    } else {
      const studentProfile = await prisma.studentProfile.findUnique({
        where: { userId: user.userId },
      });
      if (studentProfile?.groupId) {
        where = { id: studentProfile.groupId };
      } else {
        return successResponse([]);
      }
    }

    const [groups, total] = await Promise.all([
      prisma.group.findMany({
        where,
        include: {
          _count: {
            select: { students: true, groupTeachers: true, exams: true, materials: true },
          },
          groupTeachers: {
            include: {
              teacher: { include: { user: { select: { name: true, avatar: true } } } },
              subject: true,
            },
          },
        },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.group.count({ where }),
    ]);

    return paginatedResponse(groups, total, page, limit);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return errorResponse('Unauthorized', 401);
    }
    console.error('Get groups error:', error);
    return errorResponse('Internal server error', 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAuth(request, ['ADMIN']);
    const body = await request.json();
    const { name, description } = body;

    if (!name) {
      return errorResponse('Group name is required', 400);
    }

    const code = `GRP-${Date.now().toString(36).toUpperCase()}`;

    const group = await prisma.group.create({
      data: {
        name,
        description,
        code,
      },
      include: {
        _count: {
          select: { students: true, groupTeachers: true },
        },
      },
    });

    return successResponse(group, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Create group error:', error);
    return errorResponse('Internal server error', 500);
  }
}
