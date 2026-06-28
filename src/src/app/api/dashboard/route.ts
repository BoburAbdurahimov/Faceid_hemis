import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);

    if (user.role === 'TEACHER') {
      const teacherProfile = await prisma.teacherProfile.findUnique({
        where: { userId: user.userId },
      });

      const groups = await prisma.groupTeacher.findMany({
        where: { teacherId: teacherProfile?.id },
        select: { groupId: true },
      });
      const groupIds = groups.map((g) => g.groupId);

      const [totalStudents, totalGroups, totalExams, totalMaterials, recentActivity] = await Promise.all([
        prisma.studentProfile.count({ where: { groupId: { in: groupIds } } }),
        prisma.group.count({ where: { id: { in: groupIds } } }),
        prisma.exam.count({ where: { groupId: { in: groupIds } } }),
        prisma.material.count({ where: { groupId: { in: groupIds } } }),
        prisma.activityLog.findMany({
          where: { userId: user.userId },
          orderBy: { createdAt: 'desc' },
          take: 10,
        }),
      ]);

      const upcomingExams = await prisma.exam.findMany({
        where: {
          groupId: { in: groupIds },
          endTime: { gte: new Date() },
        },
        include: { subject: true, group: { select: { name: true } } },
        orderBy: { startTime: 'asc' },
        take: 5,
      });

      // Submissions per day for chart (last 7 days)
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      
      const submissions = await prisma.submission.findMany({
        where: {
          exam: { groupId: { in: groupIds } },
          createdAt: { gte: sevenDaysAgo },
        },
        select: { createdAt: true },
      });

      const submissionsByDay: Record<string, number> = {};
      for (let i = 0; i < 7; i++) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        submissionsByDay[d.toISOString().split('T')[0]] = 0;
      }
      submissions.forEach((s) => {
        const day = s.createdAt.toISOString().split('T')[0];
        if (submissionsByDay[day] !== undefined) submissionsByDay[day]++;
      });

      const chartData = Object.entries(submissionsByDay)
        .sort()
        .map(([date, count]) => ({ date, count }));

      return successResponse({
        stats: { totalStudents, totalGroups, totalExams, totalMaterials },
        upcomingExams,
        recentActivity,
        chartData,
      });
    } else {
      const studentProfile = await prisma.studentProfile.findUnique({
        where: { userId: user.userId },
        include: { group: true },
      });

      const groupId = studentProfile?.groupId;

      const [totalExams, totalMaterials, mySubmissions, upcomingExams] = await Promise.all([
        prisma.exam.count({ where: { groupId: groupId || undefined, isPublished: true } }),
        prisma.material.count({ where: { groupId: groupId || undefined } }),
        prisma.submission.count({ where: { studentId: studentProfile?.id } }),
        prisma.exam.findMany({
          where: {
            groupId: groupId || undefined,
            endTime: { gte: new Date() },
            isPublished: true,
          },
          include: { subject: true },
          orderBy: { startTime: 'asc' },
          take: 5,
        }),
      ]);

      // My ranking
      let myRank = 0;
      if (groupId) {
        const studentsAbove = await prisma.studentProfile.count({
          where: {
            groupId,
            stars: { gt: studentProfile?.stars || 0 },
          },
        });
        myRank = studentsAbove + 1;
      }

      return successResponse({
        stats: {
          totalExams,
          totalMaterials,
          mySubmissions,
          stars: studentProfile?.stars || 0,
          streak: studentProfile?.streak || 0,
          myRank,
        },
        upcomingExams,
        group: studentProfile?.group,
      });
    }
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return errorResponse('Unauthorized', 401);
    }
    console.error('Dashboard error:', error);
    return errorResponse('Internal server error', 500);
  }
}
