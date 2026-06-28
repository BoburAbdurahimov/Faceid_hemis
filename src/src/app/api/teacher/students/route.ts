import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

/**
 * GET /api/teacher/students?status=PENDING|VERIFIED|REJECTED
 * Lists students filtered by status. Teacher-only.
 */
export async function GET(request: NextRequest) {
  try {
    const teacher = await requireAuth(request, ['TEACHER']);
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'PENDING';
    const search = searchParams.get('search') || '';

    // Validate status
    if (!['PENDING', 'VERIFIED', 'REJECTED'].includes(status)) {
      return errorResponse('Invalid status filter', 400);
    }

    const students = await prisma.user.findMany({
      where: {
        role: 'STUDENT',
        status: status as 'PENDING' | 'VERIFIED' | 'REJECTED',
        ...(search ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' as const } },
            { email: { contains: search, mode: 'insensitive' as const } },
            { studentProfile: { studentId: { contains: search, mode: 'insensitive' as const } } },
          ],
        } : {}),
      },
      include: {
        studentProfile: {
          select: {
            studentId: true,
            groupId: true,
            group: { select: { name: true } },
          },
        },
        approver: {
          select: { name: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const result = students.map((s) => ({
      id: s.id,
      name: s.name,
      email: s.email,
      studentId: s.studentProfile?.studentId || null,
      groupId: s.studentProfile?.groupId || null,
      groupName: s.studentProfile?.group?.name || null,
      status: s.status,
      createdAt: s.createdAt,
      approvedBy: s.approver?.name || null,
      approvedAt: s.approvedAt,
    }));

    // Also return counts for tabs
    const [pendingCount, verifiedCount, rejectedCount] = await Promise.all([
      prisma.user.count({ where: { role: 'STUDENT', status: 'PENDING' } }),
      prisma.user.count({ where: { role: 'STUDENT', status: 'VERIFIED' } }),
      prisma.user.count({ where: { role: 'STUDENT', status: 'REJECTED' } }),
    ]);

    return successResponse({
      students: result,
      counts: { pending: pendingCount, verified: verifiedCount, rejected: rejectedCount },
    });
  } catch (error) {
    if (error instanceof Error && (error.message === 'Unauthorized' || error.message === 'Forbidden')) {
      return errorResponse(error.message, error.message === 'Unauthorized' ? 401 : 403);
    }
    console.error('Teacher students list error:', error);
    return errorResponse('Internal server error', 500);
  }
}
