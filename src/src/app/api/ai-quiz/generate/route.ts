import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth, verifyTeacherAccess } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';
import { generateQuestionsFromMaterials, extractMaterialSummary } from '@/lib/gemini';

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request, ['TEACHER']);
    const body = await request.json();
    const { groupId, subjectId } = body;

    if (!groupId || !subjectId) {
      return errorResponse('Guruh va fan tanlash shart', 400);
    }

    // Verify teacher has access to this group+subject
    if (user.role === 'TEACHER') {
      const hasAccess = await verifyTeacherAccess(user.userId, groupId, subjectId);
      if (!hasAccess) {
        return errorResponse('Siz bu guruh va fanga biriktirilmagansiz', 403);
      }
    }

    // Check if quiz already exists for today
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const existing = await prisma.aiDailyQuiz.findFirst({
      where: {
        groupId,
        subjectId,
        date: today,
      },
    });

    if (existing) {
      return errorResponse('Bugun uchun quiz allaqachon yaratilgan', 400);
    }

    // Fetch all materials for this group+subject
    const materials = await prisma.material.findMany({
      where: { groupId, subjectId },
      select: {
        id: true,
        title: true,
        description: true,
        fileUrl: true,
        fileType: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 10, // Limit to most recent 10 materials
    });

    if (materials.length === 0) {
      return errorResponse('Bu guruh va fanda hech qanday material topilmadi. Avval kutubxonaga material yuklang.', 400);
    }

    // Extract summaries from materials
    const materialsWithSummaries = await Promise.all(
      materials.map(async (m) => ({
        ...m,
        summary: await extractMaterialSummary(m.title, m.description, m.fileUrl, m.fileType),
      }))
    );

    // Aggregate weak topics from all students in the group
    const students = await prisma.studentProfile.findMany({
      where: { groupId },
      select: { weakTopics: true },
    });

    const aggregatedWeakTopics: Record<string, number> = {};
    for (const student of students) {
      if (student.weakTopics) {
        try {
          const parsed = JSON.parse(student.weakTopics);
          for (const [topic, count] of Object.entries(parsed)) {
            aggregatedWeakTopics[topic] = (aggregatedWeakTopics[topic] || 0) + (count as number);
          }
        } catch { /* skip invalid JSON */ }
      }
    }

    // Get subject name for the title
    const subject = await prisma.subject.findUnique({
      where: { id: subjectId },
      select: { name: true },
    });

    // Generate questions using Gemini
    const questions = await generateQuestionsFromMaterials(
      materialsWithSummaries,
      aggregatedWeakTopics,
      10
    );

    if (questions.length === 0) {
      return errorResponse('Gemini savollar yarata olmadi. Qayta urinib ko\'ring.', 500);
    }

    // Save to database
    const quiz = await prisma.aiDailyQuiz.create({
      data: {
        groupId,
        subjectId,
        date: today,
        title: `${subject?.name || 'Fan'} — Kunlik mashq (${today.toLocaleDateString('uz-UZ')})`,
        materialIds: JSON.stringify(materials.map(m => m.id)),
        generatedBy: user.userId,
        questions: {
          create: questions.map((q, i) => ({
            type: q.type,
            content: q.content,
            options: JSON.stringify(q.options),
            correctAnswer: q.correctAnswer,
            points: 10,
            order: i,
            bookReference: q.bookReference,
            materialId: materials.find(m => m.id === q.materialId)?.id || materials[0].id,
            weakTopicTag: q.weakTopicTag,
          })),
        },
      },
      include: {
        questions: true,
        subject: { select: { name: true, color: true } },
        group: { select: { name: true } },
      },
    });

    // Notify students
    const studentProfiles = await prisma.studentProfile.findMany({
      where: { groupId },
      select: { userId: true },
    });

    if (studentProfiles.length > 0) {
      await prisma.notification.createMany({
        data: studentProfiles.map((s) => ({
          userId: s.userId,
          type: 'NEW_EXAM' as const,
          title: '🤖 Yangi AI kunlik mashq',
          content: `${subject?.name || 'Fan'} fanidan yangi kunlik mashq tayyor! ${questions.length} ta savol.`,
          link: `/dashboard/exercises/ai-quiz/${quiz.id}`,
        })),
      });
    }

    return successResponse({
      quiz,
      questionCount: questions.length,
    }, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
      // Return Gemini-specific errors
      if (error.message.includes('Gemini') || error.message.includes('tahlil')) {
        return errorResponse(error.message, 500);
      }
    }
    console.error('Generate AI quiz error:', error);
    return errorResponse('AI quiz yaratishda xatolik yuz berdi', 500);
  }
}
