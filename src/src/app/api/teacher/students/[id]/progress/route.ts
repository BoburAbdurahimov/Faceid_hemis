import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

/**
 * GET /api/teacher/students/[id]/progress
 * Returns full learning progress data for a specific student.
 * Teacher-only.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(request, ['TEACHER']);
    const { id: studentUserId } = await params;

    // Get student user with profile
    const student = await prisma.user.findUnique({
      where: { id: studentUserId },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        studentProfile: {
          select: {
            id: true,
            studentId: true,
            stars: true,
            streak: true,
            groupId: true,
            group: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!student || !student.studentProfile) {
      return errorResponse('Talaba topilmadi', 404);
    }

    const profileId = student.studentProfile.id;

    // Fetch exam submissions
    const examSubmissions = await prisma.submission.findMany({
      where: { studentId: profileId },
      include: {
        exam: {
          select: {
            id: true,
            title: true,
            type: true,
            totalPoints: true,
            subject: { select: { name: true, color: true } },
            group: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Fetch exercise submissions
    const exerciseSubmissions = await prisma.exerciseSubmission.findMany({
      where: { studentId: profileId },
      include: {
        exercise: {
          select: {
            id: true,
            title: true,
            type: true,
            totalPoints: true,
            subject: { select: { name: true, color: true } },
            group: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Calculate overall stats
    const gradedExams = examSubmissions.filter(s => s.status === 'graded' || s.status === 'GRADED');
    const avgExamScore = gradedExams.length > 0
      ? gradedExams.reduce((sum, s) => sum + (s.score || 0), 0) / gradedExams.length
      : 0;

    const gradedExercises = exerciseSubmissions.filter(s => s.status === 'GRADED' && s.grade !== null);
    const avgExerciseScore = gradedExercises.length > 0
      ? gradedExercises.reduce((sum, s) => sum + (s.grade || 0), 0) / gradedExercises.length
      : 0;

    return successResponse({
      student: {
        id: student.id,
        name: student.name,
        email: student.email,
        studentId: student.studentProfile.studentId,
        stars: student.studentProfile.stars,
        streak: student.studentProfile.streak,
        group: student.studentProfile.group,
        createdAt: student.createdAt,
      },
      stats: {
        totalExamSubmissions: examSubmissions.length,
        gradedExams: gradedExams.length,
        avgExamScore: Math.round(avgExamScore * 10) / 10,
        totalExerciseSubmissions: exerciseSubmissions.length,
        gradedExercises: gradedExercises.length,
        avgExerciseScore: Math.round(avgExerciseScore * 10) / 10,
      },
      examSubmissions: examSubmissions.map(s => ({
        id: s.id,
        examTitle: s.exam.title,
        examType: s.exam.type,
        subjectName: s.exam.subject.name,
        subjectColor: s.exam.subject.color,
        groupName: s.exam.group.name,
        score: s.score,
        totalPoints: s.exam.totalPoints,
        status: s.status,
        flagged: s.flagged,
        createdAt: s.createdAt,
        gradedAt: s.gradedAt,
      })),
      exerciseSubmissions: exerciseSubmissions.map(s => ({
        id: s.id,
        exerciseTitle: s.exercise.title,
        exerciseType: s.exercise.type,
        subjectName: s.exercise.subject.name,
        subjectColor: s.exercise.subject.color,
        groupName: s.exercise.group.name,
        grade: s.grade,
        totalPoints: s.exercise.totalPoints,
        status: s.status,
        content: s.content ? s.content.substring(0, 200) : null,
        fileUrl: s.fileUrl,
        createdAt: s.createdAt,
      })),
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Student progress error:', error);
    return errorResponse('Internal server error', 500);
  }
}
