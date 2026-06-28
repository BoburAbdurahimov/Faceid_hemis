import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

/**
 * GET /api/topics/[id]
 * Get a single topic with all its materials, exercises, exams, and independent works.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(request);
    const { id } = await params;

    const topic = await prisma.topic.findUnique({
      where: { id },
      include: {
        subject: { select: { id: true, name: true, color: true } },
        group: { select: { id: true, name: true } },
        materials: { orderBy: { order: 'asc' } },
        exercises: {
          orderBy: { order: 'asc' },
          include: {
            _count: { select: { questions: true, submissions: true } },
          },
        },
        exams: {
          include: {
            _count: { select: { questions: true, submissions: true } },
          },
        },
        independentWorks: {
          orderBy: { createdAt: 'desc' },
          include: {
            _count: { select: { submissions: true } },
          },
        },
      },
    });

    if (!topic) {
      return errorResponse('Mavzu topilmadi', 404);
    }

    // If student, include their progress
    let resourceProgress: Record<string, boolean> = {};
    let exerciseProgress: Record<string, string> = {};

    if (user.role === 'STUDENT') {
      const profile = await prisma.studentProfile.findUnique({
        where: { userId: user.userId },
      });
      if (profile) {
        const rp = await prisma.resourceProgress.findMany({
          where: { studentId: profile.id, materialId: { in: topic.materials.map(m => m.id) } },
        });
        rp.forEach(r => { resourceProgress[r.materialId] = r.completed; });

        const es = await prisma.exerciseSubmission.findMany({
          where: { studentId: profile.id, exerciseId: { in: topic.exercises.map(e => e.id) } },
        });
        es.forEach(s => { exerciseProgress[s.exerciseId] = s.status; });
      }
    }

    return successResponse({ ...topic, resourceProgress, exerciseProgress });
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return errorResponse('Unauthorized', 401);
    }
    console.error('Get topic error:', error);
    return errorResponse('Internal server error', 500);
  }
}

/**
 * PUT /api/topics/[id]
 * Update a topic. Teacher-only.
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(request, ['TEACHER']);
    const { id } = await params;
    const body = await request.json();
    const { title, description, order } = body;

    const topic = await prisma.topic.update({
      where: { id },
      data: {
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description }),
        ...(order !== undefined && { order }),
      },
    });

    return successResponse(topic);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Update topic error:', error);
    return errorResponse('Internal server error', 500);
  }
}

/**
 * DELETE /api/topics/[id]
 * Delete a topic. Teacher-only.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(request, ['TEACHER']);
    const { id } = await params;

    await prisma.topic.delete({ where: { id } });
    return successResponse({ message: 'Mavzu o\'chirildi' });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Delete topic error:', error);
    return errorResponse('Internal server error', 500);
  }
}
