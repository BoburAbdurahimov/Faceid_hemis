import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

// POST /api/admin/assign - Assign Teacher to Group for a Subject
export async function POST(request: NextRequest) {
  try {
    await requireAuth(request, ['ADMIN']);
    const body = await request.json();
    const { teacherId, groupId, subjectId } = body; // note: teacherId is teacherProfile.id, not user.id

    if (!teacherId || !groupId || !subjectId) {
      return errorResponse('teacherId, groupId, subjectId required', 400);
    }

    // Check if already assigned
    const existing = await prisma.groupTeacher.findUnique({
      where: {
        groupId_teacherId_subjectId: {
          groupId, teacherId, subjectId
        }
      }
    });

    if (existing) {
      return errorResponse('This assignment already exists', 400);
    }

    const assignment = await prisma.groupTeacher.create({
      data: { groupId, teacherId, subjectId },
      include: {
        group: { select: { name: true } },
        subject: { select: { name: true } }
      }
    });

    return successResponse(assignment, 201);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
    console.error('Create assignment error:', error);
    return errorResponse('Internal server error', 500);
  }
}

// DELETE /api/admin/assign - Remove assignment
export async function DELETE(request: NextRequest) {
  try {
    await requireAuth(request, ['ADMIN']);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) return errorResponse('Assignment ID required', 400);

    await prisma.groupTeacher.delete({
      where: { id }
    });

    return successResponse({ message: 'Assignment removed' });
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
    console.error('Delete assignment error:', error);
    return errorResponse('Internal server error', 500);
  }
}
