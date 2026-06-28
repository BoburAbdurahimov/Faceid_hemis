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
    const subjectId = searchParams.get('subjectId');
    const categoryId = searchParams.get('categoryId');
    const search = searchParams.get('search');

    const where: any = {};
    if (groupId) where.groupId = groupId;
    if (subjectId) where.subjectId = subjectId;
    if (categoryId) where.categoryId = categoryId;
    if (search) where.title = { contains: search, mode: 'insensitive' };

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

    const [materials, total] = await Promise.all([
      prisma.material.findMany({
        where,
        include: {
          subject: true,
          group: { select: { name: true } },
          category: true,
        },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.material.count({ where }),
    ]);

    return paginatedResponse(materials, total, page, limit);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return errorResponse('Unauthorized', 401);
    }
    console.error('Get materials error:', error);
    return errorResponse('Internal server error', 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request, ['TEACHER']);
    const body = await request.json();
    const { title, description, fileUrl, fileName, fileType, fileSize, groupId, subjectId, categoryId } = body;

    if (!title || !fileUrl || !groupId || !subjectId) {
      return errorResponse('Title, file, group, and subject are required', 400);
    }

    // Verify teacher is assigned to this group+subject
    if (user.role === 'TEACHER') {
      const hasAccess = await verifyTeacherAccess(user.userId, groupId, subjectId);
      if (!hasAccess) {
        return errorResponse('Siz bu guruh va fanga biriktirilmagansiz', 403);
      }
    }

    const material = await prisma.material.create({
      data: {
        title,
        description,
        fileUrl,
        fileName: fileName || 'file',
        fileType: fileType || 'application/octet-stream',
        fileSize: fileSize || 0,
        groupId,
        subjectId,
        categoryId: categoryId || null,
        uploadedBy: user.userId,
      },
      include: {
        subject: true,
        group: { select: { name: true } },
      },
    });

    // Notify students in the group
    const students = await prisma.studentProfile.findMany({
      where: { groupId },
      select: { userId: true },
    });

    if (students.length > 0) {
      await prisma.notification.createMany({
        data: students.map((s) => ({
          userId: s.userId,
          type: 'NEW_MATERIAL' as const,
          title: 'Yangi material',
          content: `"${title}" faniga yangi material yuklandi`,
          link: `/dashboard/library`,
        })),
      });
    }

    return successResponse(material, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Create material error:', error);
    return errorResponse('Internal server error', 500);
  }
}
