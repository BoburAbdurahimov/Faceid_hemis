import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { generateToken, createSession } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

// The face-verification service runs on Render's free tier, which cold-starts
// (~20-30s) after idle. Allow the function to wait rather than timing out at the
// default ~10s, so the first optical login after a sleep doesn't fail.
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, faceData } = body;

    if (!email || !faceData) {
      return errorResponse('Email va yuz ma\'lumoti (rasm) talab qilinadi', 400);
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        studentProfile: true,
      },
    });

    if (!user) {
      return errorResponse('Bunday foydalanuvchi topilmadi', 404);
    }

    if (user.role !== 'STUDENT') {
      return errorResponse('Siz talaba emassiz', 400);
    }

    if (user.status === 'PENDING') {
      return errorResponse('Sizning hisobingiz hali tasdiqlanmagan. O\'qituvchi tasdiqlashini kuting.', 403);
    }

    if (user.status === 'REJECTED') {
      return errorResponse('Sizning ro\'yxatdan o\'tishingiz rad etilgan. O\'qituvchingiz bilan bog\'laning.', 403);
    }

    const studentProfile = user.studentProfile;
    if (!studentProfile || !studentProfile.faceData) {
      return errorResponse('Bu hisobda yuz ma\'lumotlari (Face ID) ro\'yxatdan o\'tmagan.', 400);
    }

    // Forward known and captured faces to python service
    const faceServiceUrl = process.env.FACE_SERVICE_URL || 'http://localhost:8000';
    try {
      const verifyResponse = await fetch(`${faceServiceUrl}/verify-face`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          known_face: studentProfile.faceData,
          check_face: faceData,
        }),
      });

      if (!verifyResponse.ok) {
         throw new Error('Face service error');
      }

      const verifyResult = await verifyResponse.json();

      if (!verifyResult.verified) {
        return errorResponse('Yuz mos kelmadi. Boshqatdan urinib ko\'ring', 401);
      }

      // If matched, log them in
      const token = generateToken({
        userId: user.id,
        role: user.role,
        email: user.email || undefined,
        username: user.username || undefined,
        name: user.name,
      });

      await createSession(user.id, token);

      // Update last login
      await prisma.user.update({
        where: { id: user.id },
        data: { lastLogin: new Date() },
      });

      // Log activity
      await prisma.activityLog.create({
        data: {
          userId: user.id,
          action: 'LOGIN',
          details: 'Student logged in with Face ID',
        },
      });

      const { password: _, ...userWithoutPassword } = user;

      // Update faceVerified flag if not set yet
      if (!studentProfile.faceVerified) {
        await prisma.studentProfile.update({
           where: { id: studentProfile.id },
           data: { faceVerified: true }
        });
      }

      const response = successResponse({
        user: userWithoutPassword,
        token,
        needsFaceVerification: false,
        message: 'Muvaffaqiyatli kirdingiz',
      });

      response.cookies.set('auth-token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 7,
        path: '/',
      });

      return response;
    } catch (error) {
      console.error('Face verification service error', error);
      return errorResponse('Face ID xizmati vaqtincha ishlamayapti (Python xizmati ishlayotganiga ishonch hosil qiling).', 503);
    }

  } catch (error) {
    console.error('Optical face login error:', error);
    return errorResponse('Server xatoligi yuz berdi', 500);
  }
}
