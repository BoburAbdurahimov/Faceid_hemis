import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth, verifyTeacherAccess } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

/**
 * GET /api/topics?subjectId=...&groupId=...
 * List topics for a subject+group, ordered by `order`.
 */
export async function GET(request: NextRequest) {
  try {
    await requireAuth(request);
    const { searchParams } = new URL(request.url);
    const subjectId = searchParams.get('subjectId');
    const groupId = searchParams.get('groupId');

    if (!subjectId || !groupId) {
      return errorResponse('subjectId va groupId talab qilinadi', 400);
    }

    const topics = await prisma.topic.findMany({
      where: { subjectId, groupId },
      include: {
        _count: {
          select: { materials: true, exercises: true, exams: true, independentWorks: true },
        },
      },
      orderBy: { order: 'asc' },
    });

    return successResponse(topics);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return errorResponse('Unauthorized', 401);
    }
    console.error('Get topics error:', error);
    return errorResponse('Internal server error', 500);
  }
}

/**
 * POST /api/topics
 * Create a new topic. Teacher-only.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request, ['TEACHER']);
    const body = await request.json();
    const { subjectId, groupId, title, description, order } = body;

    if (!subjectId || !groupId || !title) {
      return errorResponse('subjectId, groupId va title talab qilinadi', 400);
    }

    if (user.role === 'TEACHER') {
      const hasAccess = await verifyTeacherAccess(user.userId, groupId, subjectId);
      if (!hasAccess) {
        return errorResponse('Siz bu guruh va fanga biriktirilmagansiz', 403);
      }
    }

    // Auto-calculate order if not provided
    let topicOrder = order;
    if (topicOrder === undefined || topicOrder === null) {
      const lastTopic = await prisma.topic.findFirst({
        where: { subjectId, groupId },
        orderBy: { order: 'desc' },
      });
      topicOrder = (lastTopic?.order ?? -1) + 1;
    }

    const topic = await prisma.topic.create({
      data: {
        subjectId,
        groupId,
        title,
        description: description || null,
        order: topicOrder,
      },
      include: {
        _count: {
          select: { materials: true, exercises: true, exams: true, independentWorks: true },
        },
      },
    });

    return successResponse(topic, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Create topic error:', error);
    return errorResponse('Internal server error', 500);
  }
}
