import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

// GET /api/admin/schedule?groupId=... or ?teacherId=...
export async function GET(request: NextRequest) {
  try {
    await requireAuth(request); // Open to all logged-in, they might want to view schedule
    const { searchParams } = new URL(request.url);
    const groupId = searchParams.get('groupId');
    const teacherId = searchParams.get('teacherId');

    const whereClause: any = {};
    if (groupId) whereClause.groupId = groupId;
    if (teacherId) whereClause.teacherId = teacherId;

    const schedules = await prisma.schedule.findMany({
      where: whereClause,
      include: {
        group: { select: { name: true } },
        subject: { select: { name: true, color: true } },
        teacher: { include: { user: { select: { name: true } } } }
      },
      orderBy: [
        { dayOfWeek: 'asc' },
        { startTime: 'asc' }
      ]
    });

    return successResponse(schedules);
  } catch (error) {
    console.error('Get schedule error:', error);
    return errorResponse('Internal server error', 500);
  }
}

// POST /api/admin/schedule
export async function POST(request: NextRequest) {
  try {
    await requireAuth(request, ['ADMIN']);
    const body = await request.json();
    const { groupId, subjectId, teacherId, dayOfWeek, startTime, endTime, room } = body;

    if (!groupId || !subjectId || !teacherId || dayOfWeek === undefined || !startTime || !endTime || !room) {
      return errorResponse('Barcha maydonlar to\'ldirilishi shart', 400);
    }

    const schedule = await prisma.schedule.create({
      data: {
        groupId, subjectId, teacherId,
        dayOfWeek: parseInt(dayOfWeek, 10),
        startTime, endTime, room
      },
      include: {
        group: { select: { name: true } },
        subject: { select: { name: true, color: true } },
        teacher: { include: { user: { select: { name: true } } } }
      }
    });

    return successResponse(schedule, 201);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
    console.error('Create schedule error:', error);
    return errorResponse('Internal server error', 500);
  }
}
