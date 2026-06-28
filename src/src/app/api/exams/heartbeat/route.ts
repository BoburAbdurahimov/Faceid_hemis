import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request, ['STUDENT']);
    const body = await request.json();
    const { examId, violations } = body;

    if (!examId || !violations || !Array.isArray(violations)) {
      return errorResponse('Missing required fields', 400);
    }

    const studentProfile = await prisma.studentProfile.findUnique({
      where: { userId: user.userId },
    });

    if (!studentProfile) {
      return errorResponse('Student not found', 404);
    }

    let submission = await prisma.submission.findFirst({
      where: {
        studentId: studentProfile.id,
        examId,
        status: 'in_progress',
      },
    });

    if (!submission) {
      const existingSubmissions = await prisma.submission.count({
        where: { studentId: studentProfile.id, examId, status: { not: 'in_progress' } },
      });

      const exam = await prisma.exam.findUnique({ where: { id: examId } });
      if (!exam || existingSubmissions >= exam.attemptLimit) {
        return errorResponse('Cannot create heartbeat submission', 400);
      }

      submission = await prisma.submission.create({
        data: {
          studentId: studentProfile.id,
          examId,
          status: 'in_progress',
          attemptNumber: existingSubmissions + 1,
        },
      });
    }

    let existingViolations = [];
    if (submission.violations) {
      try {
        existingViolations = JSON.parse(submission.violations);
      } catch (e) {}
    }

    const violationMap = new Map();
    existingViolations.forEach((v: any) => violationMap.set(v.timestamp, v));
    violations.forEach((v: any) => violationMap.set(v.timestamp, v));

    const mergedViolations = Array.from(violationMap.values());
    const flagged = mergedViolations.length >= 3;

    await prisma.submission.update({
      where: { id: submission.id },
      data: {
        violations: JSON.stringify(mergedViolations),
        flagged: submission.flagged || flagged,
      },
    });

    return successResponse({ success: true });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Heartbeat error:', error);
    return errorResponse('Internal server error', 500);
  }
}
