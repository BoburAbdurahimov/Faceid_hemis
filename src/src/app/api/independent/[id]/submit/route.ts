import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

/**
 * POST /api/independent/[id]/submit
 * Student submits their independent work.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(request, ['STUDENT']);
    const { id: workId } = await params;
    const body = await request.json();
    const { content, fileUrl } = body;

    if (!content && !fileUrl) {
      return errorResponse('Matn yoki fayl talab qilinadi', 400);
    }

    const profile = await prisma.studentProfile.findUnique({ where: { userId: user.userId } });
    if (!profile) return errorResponse('Profil topilmadi', 404);

    const work = await prisma.independentWork.findUnique({
      where: { id: workId },
      include: { topic: { select: { groupId: true, materials: { select: { id: true } } } } },
    });
    if (!work) return errorResponse('Mustaqil ish topilmadi', 404);

    // Check deadline
    if (new Date() > work.dueDate) {
      return errorResponse('Topshirish muddati tugagan', 400);
    }

    // Check resource gate: all topic materials must be completed
    if (work.topic.materials.length > 0) {
      const completedCount = await prisma.resourceProgress.count({
        where: {
          studentId: profile.id,
          materialId: { in: work.topic.materials.map(m => m.id) },
          completed: true,
        },
      });
      if (completedCount < work.topic.materials.length) {
        return errorResponse('Avval barcha resurslarni o\'zlashtiring', 403);
      }
    }

    // Upsert submission
    const submission = await prisma.independentSubmission.upsert({
      where: { workId_studentId: { workId, studentId: profile.id } },
      update: { content: content || '', fileUrl: fileUrl || null, status: 'SUBMITTED', updatedAt: new Date() },
      create: {
        workId,
        studentId: profile.id,
        content: content || '',
        fileUrl: fileUrl || null,
        status: 'SUBMITTED',
      },
    });

    // Notify teachers
    try {
      const studentUser = await prisma.user.findUnique({ where: { id: user.userId }, select: { name: true } });
      const groupTeachers = await prisma.groupTeacher.findMany({
        where: { groupId: work.topic.groupId },
        include: { teacher: { select: { userId: true } } },
      });
      const teacherIds = [...new Set(groupTeachers.map(gt => gt.teacher.userId))];
      if (teacherIds.length > 0) {
        await prisma.notification.createMany({
          data: teacherIds.map(uid => ({
            userId: uid,
            type: 'GRADE' as const,
            title: 'Mustaqil ish topshirildi',
            content: `${studentUser?.name || 'Talaba'} "${work.title}" mustaqil ishini topshirdi — baholash kerak`,
            link: `/dashboard/independent/${workId}`,
          })),
        });
      }
    } catch (e) { console.error('Notification error:', e); }

    return successResponse(submission, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Submit independent work error:', error);
    return errorResponse('Internal server error', 500);
  }
}
