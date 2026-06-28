import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';
import { startOfWeek, endOfWeek, startOfMonth, endOfMonth, parseISO } from 'date-fns';

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    
    // For this unified endpoint, we will return:
    // 1. Weekly schedule (classes) based on user's groups/assignments
    // 2. Deadlines (exams, exercises, independent work)
    // 3. Grading deadlines (for teachers)

    let classSchedules: any[] = [];
    let deadlines: any[] = [];

    // STUDENT View
    if (user.role === 'STUDENT') {
      const profile = await prisma.studentProfile.findUnique({ where: { userId: user.userId } });
      if (profile?.groupId) {
        // Fetch class schedules
        classSchedules = await prisma.schedule.findMany({
          where: { groupId: profile.groupId },
          include: { subject: { select: { name: true, color: true } }, teacher: { include: { user: { select: { name: true } } } } }
        });

        // Fetch exam deadlines (upcoming exams)
        const exams = await prisma.exam.findMany({
          where: { groupId: profile.groupId, isPublished: true, endTime: { gte: new Date() } },
          select: { id: true, title: true, startTime: true, endTime: true, subject: { select: { color: true } } }
        });
        
        // Fetch exercise deadlines
        const exercises = await prisma.exercise.findMany({
          where: { groupId: profile.groupId, dueDate: { not: null, gte: new Date() } },
          select: { id: true, title: true, dueDate: true, subject: { select: { color: true } } }
        });

        // Fetch independent work deadlines
        const independent = await prisma.independentWork.findMany({
          where: { topic: { groupId: profile.groupId }, dueDate: { gte: new Date() } },
          select: { id: true, title: true, dueDate: true, topic: { select: { subject: { select: { color: true } } } } }
        });

        deadlines = [
          ...exams.map(e => ({ type: 'EXAM', id: e.id, title: e.title, date: e.endTime, color: e.subject.color })),
          ...exercises.map(e => ({ type: 'EXERCISE', id: e.id, title: e.title, date: e.dueDate, color: e.subject.color })),
          ...independent.map(i => ({ type: 'INDEPENDENT', id: i.id, title: i.title, date: i.dueDate, color: i.topic.subject.color }))
        ];
      }
    } 
    // TEACHER View
    else if (user.role === 'TEACHER') {
      const profile = await prisma.teacherProfile.findUnique({ where: { userId: user.userId } });
      if (profile) {
        classSchedules = await prisma.schedule.findMany({
          where: { teacherId: profile.id },
          include: { subject: { select: { name: true, color: true } }, group: { select: { name: true } } }
        });

        const assignments = await prisma.groupTeacher.findMany({ where: { teacherId: profile.id } });
        const groupIds = assignments.map(a => a.groupId);

        // Fetch grading deadlines (Exercises)
        const exercises = await prisma.exercise.findMany({
          where: { createdBy: user.userId, gradingDeadline: { not: null, gte: new Date() } },
          select: { id: true, title: true, gradingDeadline: true, subject: { select: { color: true } } }
        });

        // Exams
        const exams = await prisma.exam.findMany({
          where: { createdBy: user.userId, gradingDeadline: { not: null, gte: new Date() } },
          select: { id: true, title: true, gradingDeadline: true, subject: { select: { color: true } } }
        });

        deadlines = [
          ...exercises.map(e => ({ type: 'GRADING_EXERCISE', id: e.id, title: `Baholash: ${e.title}`, date: e.gradingDeadline, color: e.subject.color })),
          ...exams.map(e => ({ type: 'GRADING_EXAM', id: e.id, title: `Baholash: ${e.title}`, date: e.gradingDeadline, color: e.subject.color }))
        ];
      }
    }

    return successResponse({ classSchedules, deadlines });
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
    console.error('Get calendar error:', error);
    return errorResponse('Internal server error', 500);
  }
}
