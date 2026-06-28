import { NextRequest } from 'next/server';
import mammoth from 'mammoth';
import { requireAuth } from '@/lib/auth';
import { extractQuestionsFromDocument } from '@/lib/gemini';
import { successResponse, errorResponse } from '@/lib/api-response';

// Gemini + a large PDF can take a while; allow the full cold-start/processing window.
export const maxDuration = 60;

/**
 * POST /api/exams/[id]/parse-document
 * Body: { fileUrl, fileType }
 * Reads an uploaded Word/PDF/image test document and uses Gemini to extract its
 * questions into the platform's question structure. Returns { questions }.
 * The client previews them and imports via PUT /api/exams/[id] { addQuestions }.
 */
export async function POST(request: NextRequest) {
  try {
    await requireAuth(request, ['TEACHER']);
    const body = await request.json();
    const { fileUrl, fileType } = body as { fileUrl?: string; fileType?: string };

    if (!fileUrl) {
      return errorResponse('Fayl manzili (fileUrl) talab qilinadi', 400);
    }

    const fileRes = await fetch(fileUrl);
    if (!fileRes.ok) {
      return errorResponse('Faylni o\'qib bo\'lmadi', 400);
    }
    const arrayBuffer = await fileRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const type = (fileType || '').toLowerCase();
    const isDocx =
      type.includes('wordprocessingml') ||
      type.includes('msword') ||
      fileUrl.toLowerCase().endsWith('.docx') ||
      fileUrl.toLowerCase().endsWith('.doc');
    const isPdf = type.includes('pdf') || fileUrl.toLowerCase().endsWith('.pdf');
    const isImage = type.startsWith('image/');

    let questions;
    if (isDocx) {
      const { value: text } = await mammoth.extractRawText({ buffer });
      if (!text || !text.trim()) {
        return errorResponse('Word hujjatidan matn topilmadi', 400);
      }
      questions = await extractQuestionsFromDocument({ text });
    } else if (isPdf) {
      questions = await extractQuestionsFromDocument({
        base64: buffer.toString('base64'),
        mimeType: 'application/pdf',
      });
    } else if (isImage) {
      questions = await extractQuestionsFromDocument({
        base64: buffer.toString('base64'),
        mimeType: fileType,
      });
    } else {
      return errorResponse('Faqat PDF, Word (.docx) yoki rasm fayllar qo\'llab-quvvatlanadi', 400);
    }

    return successResponse({ questions, count: questions.length });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
      if (error.message.includes('GEMINI_API_KEY')) {
        return errorResponse('AI xizmati sozlanmagan (GEMINI_API_KEY yo\'q).', 503);
      }
      if (error.message.includes('429')) {
        return errorResponse('AI xizmati limiti (kvota) tugadi. Birozdan so\'ng qayta urinib ko\'ring.', 429);
      }
      if (error.message.startsWith('Gemini API error')) {
        // Surface the upstream status (not sensitive) so the cause is clear.
        return errorResponse(`AI xizmati hozircha javob bermayapti (${error.message}). Keyinroq urinib ko'ring.`, 502);
      }
    }
    console.error('Parse document error:', error);
    return errorResponse('Hujjatni tahlil qilishda xatolik yuz berdi', 500);
  }
}
