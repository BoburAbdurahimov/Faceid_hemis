/**
 * Gemini AI client for generating quiz questions from library materials.
 * Uses the REST API directly — no SDK dependency needed.
 */

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

interface GeneratedQuestion {
  type: 'MULTIPLE_CHOICE' | 'TRUE_FALSE';
  content: string;
  options: string[];
  correctAnswer: string;
  bookReference: string;
  materialTitle: string;
  materialId: string;
  weakTopicTag: string;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
  error?: {
    message: string;
  };
}

/**
 * Call Gemini API with a given prompt.
 */
async function callGemini(prompt: string): Promise<string> {
  if (!GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{
        parts: [{ text: prompt }],
      }],
      generationConfig: {
        temperature: 0.7,
        topP: 0.9,
        maxOutputTokens: 8192,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('Gemini API error:', response.status, errorText);
    throw new Error(`Gemini API error: ${response.status}`);
  }

  const data: GeminiResponse = await response.json();

  if (data.error) {
    throw new Error(`Gemini API error: ${data.error.message}`);
  }

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('No response from Gemini API');
  }

  return text;
}

/**
 * Extract text content from a file URL.
 * For PDFs and documents, we ask Gemini to describe the content based on the URL.
 * For direct text content, we just return it.
 */
export async function extractMaterialSummary(
  title: string,
  description: string | null,
  fileUrl: string,
  fileType: string
): Promise<string> {
  // If it's an image, just note it
  if (fileType.startsWith('image/')) {
    return `Material: "${title}". ${description || ''}. (Rasm material)`;
  }

  // For PDF/docs: we can't directly extract text in the API route,
  // so we build a summary from the available metadata
  let summary = `Material nomi: "${title}"`;
  if (description) {
    summary += `\nTavsifi: ${description}`;
  }
  summary += `\nFayl turi: ${fileType}`;
  summary += `\nFayl URL: ${fileUrl}`;

  // If the description is rich enough, use it
  if (description && description.length > 50) {
    return summary;
  }

  // For PDFs, try to fetch and extract text via Gemini vision
  if (fileType === 'application/pdf') {
    try {
      const pdfResponse = await fetch(fileUrl);
      if (pdfResponse.ok) {
        const buffer = await pdfResponse.arrayBuffer();
        const base64 = Buffer.from(buffer).toString('base64');

        const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [
                {
                  inlineData: {
                    mimeType: 'application/pdf',
                    data: base64,
                  },
                },
                {
                  text: `Bu PDF hujjatning mazmunini o'zbek tilida batafsil yozing. 
Har bir bob, mavzu va muhim tushunchalarni qayd eting. 
Sahifa raqamlarini ko'rsating agar mavjud bo'lsa.
Bu ma'lumot keyinchalik test savollari yaratish uchun ishlatiladi.`,
                },
              ],
            }],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 8192,
            },
          }),
        });

        if (response.ok) {
          const data: GeminiResponse = await response.json();
          const extractedText = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (extractedText) {
            return `Material nomi: "${title}"\n\nMazmuni:\n${extractedText}`;
          }
        }
      }
    } catch (err) {
      console.error('PDF extraction failed, using metadata only:', err);
    }
  }

  return summary;
}

/**
 * Generate quiz questions from material content using Gemini.
 * Takes into account student weakness data to focus on problem areas.
 */
export async function generateQuestionsFromMaterials(
  materials: Array<{
    id: string;
    title: string;
    description: string | null;
    fileUrl: string;
    fileType: string;
    summary?: string;
  }>,
  weakTopics: Record<string, number>, // { "topicTag": errorCount }
  questionCount: number = 10
): Promise<GeneratedQuestion[]> {
  // Build material context
  const materialContext = materials.map((m, i) => {
    return `--- Material ${i + 1} ---\nID: ${m.id}\nNomi: ${m.title}\nMazmuni: ${m.summary || m.description || 'Tavsif mavjud emas'}\n`;
  }).join('\n');

  // Build weakness context
  let weaknessContext = '';
  if (Object.keys(weakTopics).length > 0) {
    const sorted = Object.entries(weakTopics)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10);
    weaknessContext = `\n\nTalabalar eng ko'p xato qiladigan mavzular (ko'proq savol yarating bu mavzulardan):
${sorted.map(([topic, count]) => `- "${topic}": ${count} marta xato qilingan`).join('\n')}`;
  }

  const prompt = `Sen ta'lim platformasi uchun test savollari yaratuvchi AI assistantsisan.

Quyidagi o'quv materiallardan ${questionCount} ta test savoli yarat.

MATERIALLAR:
${materialContext}
${weaknessContext}

MUHIM QOIDALAR:
1. Har bir savol FAQAT berilgan materiallar asosida bo'lsin
2. Savollar o'zbek tilida bo'lsin
3. Har bir savol uchun materialdan aniq qaysi qismdan olinganini ko'rsat (kitob nomi, bob, mavzu, sahifa agar ma'lum bo'lsa)
4. Talabalar xato qiladigan mavzularga ko'proq e'tibor ber
5. Savollar turli qiyinlik darajasida bo'lsin (oson, o'rtacha, qiyin)
6. Har bir variantda 4 ta tanlov bo'lsin (A, B, C, D)

Javobni FAQAT quyidagi JSON formatda qaytar (boshqa hech narsa yozma):

[
  {
    "type": "MULTIPLE_CHOICE",
    "content": "Savol matni",
    "options": ["A varianti", "B varianti", "C varianti", "D varianti"],
    "correctAnswer": "To'g'ri javob (variantlardan biri)",
    "bookReference": "Material nomi, bob/mavzu, sahifa (agar ma'lum bo'lsa)",
    "materialId": "material_id_from_above",
    "materialTitle": "Material nomi",
    "weakTopicTag": "mavzu:pastki_mavzu"
  }
]

${questionCount} ta savol yarat. Faqat MULTIPLE_CHOICE va TRUE_FALSE turlaridan foydalaning.
TRUE_FALSE turi uchun options ["Ha", "Yo'q"] bo'lsin.`;

  const responseText = await callGemini(prompt);

  try {
    // Parse the JSON response
    let parsed: GeneratedQuestion[];

    // Try direct parsing first
    try {
      parsed = JSON.parse(responseText);
    } catch {
      // Try to extract JSON from the response
      const jsonMatch = responseText.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('Could not parse Gemini response as JSON');
      }
    }

    // Validate and clean the response
    return parsed
      .filter(q => q.content && q.options && q.correctAnswer && q.bookReference)
      .map((q, i) => ({
        type: (q.type === 'TRUE_FALSE' ? 'TRUE_FALSE' : 'MULTIPLE_CHOICE') as 'MULTIPLE_CHOICE' | 'TRUE_FALSE',
        content: q.content,
        options: Array.isArray(q.options) ? q.options : [],
        correctAnswer: q.correctAnswer,
        bookReference: q.bookReference || 'Noma\'lum manba',
        materialTitle: q.materialTitle || '',
        materialId: q.materialId || materials[0]?.id || '',
        weakTopicTag: q.weakTopicTag || `topic_${i}`,
      }))
      .slice(0, questionCount);
  } catch (err) {
    console.error('Failed to parse Gemini response:', err);
    console.error('Raw response:', responseText.substring(0, 500));
    throw new Error('Gemini javobini tahlil qilib bo\'lmadi. Qayta urinib ko\'ring.');
  }
}

export { type GeneratedQuestion };

export interface ExtractedQuestion {
  type: 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'SHORT_ANSWER';
  content: string;
  options: string[];
  correctAnswer: string;
  points: number;
}

const EXTRACT_PROMPT = `You are converting an existing test/exam document into structured data.

Extract EVERY question you find in the provided document. For each question return:
- "type": one of "MULTIPLE_CHOICE" (has answer choices), "TRUE_FALSE" (true/false or Ha/Yo'q), "SHORT_ANSWER" (open/no choices).
- "content": the full question text (keep the original language; do NOT translate).
- "options": array of the answer choices. For MULTIPLE_CHOICE include all choices WITHOUT the "A)"/"1." labels. For TRUE_FALSE use exactly ["Ha", "Yo'q"]. For SHORT_ANSWER use [].
- "correctAnswer": the correct answer. For MULTIPLE_CHOICE it MUST be EXACTLY equal to one of the strings in "options". For TRUE_FALSE it must be "Ha" or "Yo'q". For SHORT_ANSWER the expected answer (or "" if unknown).
- "points": the marks for the question if stated, otherwise 10.

If the document marks correct answers (bold, *, an answer key, etc.) use them. If a question's correct answer is genuinely not indicated, still include the question with your best guess for MULTIPLE_CHOICE, or "" for SHORT_ANSWER.

Return ONLY a JSON array, no markdown, no commentary:
[{"type":"MULTIPLE_CHOICE","content":"...","options":["..."],"correctAnswer":"...","points":10}]`;

/**
 * Extract exam questions from an uploaded test document (PDF/image sent as
 * base64 inline data, or DOCX/text extracted to plain text by the caller).
 */
export async function extractQuestionsFromDocument(input: {
  text?: string;
  base64?: string;
  mimeType?: string;
}): Promise<ExtractedQuestion[]> {
  if (!GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const parts: Array<Record<string, unknown>> = [];
  if (input.base64 && input.mimeType) {
    parts.push({ inlineData: { mimeType: input.mimeType, data: input.base64 } });
    parts.push({ text: EXTRACT_PROMPT });
  } else if (input.text) {
    parts.push({ text: `${EXTRACT_PROMPT}\n\nDOCUMENT TEXT:\n${input.text.slice(0, 100000)}` });
  } else {
    throw new Error('No document content provided');
  }

  const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 8192,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error('Gemini extract error:', response.status, errText);
    throw new Error(`Gemini API error: ${response.status}`);
  }

  const data: GeminiResponse = await response.json();
  if (data.error) throw new Error(`Gemini API error: ${data.error.message}`);
  const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!responseText) throw new Error('No response from Gemini API');

  let parsed: ExtractedQuestion[];
  try {
    parsed = JSON.parse(responseText);
  } catch {
    const m = responseText.match(/\[[\s\S]*\]/);
    if (!m) throw new Error('Gemini javobini tahlil qilib bo\'lmadi');
    parsed = JSON.parse(m[0]);
  }

  const VALID = ['MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER'];
  return (Array.isArray(parsed) ? parsed : [])
    .filter(q => q && q.content && VALID.includes(q.type))
    .map(q => {
      let options = Array.isArray(q.options) ? q.options.map(o => String(o)).filter(Boolean) : [];
      let correctAnswer = q.correctAnswer != null ? String(q.correctAnswer) : '';
      if (q.type === 'TRUE_FALSE') {
        options = ['Ha', "Yo'q"];
      }
      // Ensure MC correctAnswer exactly matches an option when possible.
      if (q.type === 'MULTIPLE_CHOICE' && correctAnswer) {
        const match = options.find(o => o.toLowerCase() === correctAnswer.toLowerCase());
        if (match) correctAnswer = match;
      }
      return {
        type: q.type,
        content: String(q.content),
        options,
        correctAnswer,
        points: Number(q.points) > 0 ? Number(q.points) : 10,
      };
    });
}
