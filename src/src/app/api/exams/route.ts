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
    const type = searchParams.get('type');

    const where: Record<string, unknown> = {};
    if (groupId) where.groupId = groupId;
    if (type) where.type = type;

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

    const [exams, total] = await Promise.all([
      prisma.exam.findMany({
        where,
        include: {
          subject: true,
          group: { select: { name: true } },
          _count: { select: { questions: true, submissions: true } },
        },
        skip,
        take: limit,
        orderBy: { startTime: 'desc' },
      }),
      prisma.exam.count({ where }),
    ]);

    return paginatedResponse(exams, total, page, limit);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return errorResponse('Unauthorized', 401);
    }
    console.error('Get exams error:', error);
    return errorResponse('Internal server error', 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request, ['TEACHER']);
    const body = await request.json();
    const {
      title, description, type, groupId, subjectId,
      startTime, endTime, duration, attemptLimit, totalPoints,
      questions, isPublished,
    } = body;

    if (!title || !type || !groupId || !subjectId || !startTime || !endTime || !duration) {
      return errorResponse('Missing required fields', 400);
    }

    if (user.role === 'TEACHER') {
      const hasAccess = await verifyTeacherAccess(user.userId, groupId, subjectId);
      if (!hasAccess) {
        return errorResponse('Siz bu guruh va fanga biriktirilmagansiz', 403);
      }
    }

    const exam = await prisma.exam.create({
      data: {
        title,
        description,
        type,
        groupId,
        subjectId,
        createdBy: user.userId,
        startTime: new Date(startTime),
        endTime: new Date(endTime),
        duration,
        attemptLimit: attemptLimit || 1,
        totalPoints: totalPoints || 100,
        isPublished: isPublished || false,
        gradingDeadline: new Date(new Date(endTime).getTime() + 7 * 24 * 60 * 60 * 1000),
        questions: questions ? {
          create: questions.map((q: { type: string; content: string; options?: string; correctAnswer?: string; points?: number; }, i: number) => ({
            type: q.type,
            content: q.content,
            options: q.options ? (typeof q.options === 'string' ? q.options : JSON.stringify(q.options)) : null,
            correctAnswer: q.correctAnswer || null,
            points: q.points || 10,
            order: i,
          })),
        } : undefined,
      },
      include: {
        questions: true,
        subject: true,
        group: { select: { name: true } },
      },
    });

    // Notify students if published
    if (isPublished) {
      const students = await prisma.studentProfile.findMany({
        where: { groupId },
        select: { userId: true },
      });

      if (students.length > 0) {
        await prisma.notification.createMany({
          data: students.map((s) => ({
            userId: s.userId,
            type: 'NEW_EXAM' as const,
            title: 'Yangi imtihon',
            content: `"${title}" imtihoni e'lon qilindi`,
            link: `/dashboard/exams`,
          })),
        });
      }
    }

    return successResponse(exam, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Create exam error:', error);
    return errorResponse('Internal server error', 500);
  }
}
