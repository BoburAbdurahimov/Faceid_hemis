import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { authenticateRequest } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

// The face-verification service cold-starts (~20-30s) on Render's free tier.
// Allow the function to wait rather than timing out at the default ~10s.
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const payload = await authenticateRequest(request);
    if (!payload || payload.role !== 'STUDENT') {
      return errorResponse('Unauthorized', 401);
    }

    const body = await request.json();
    const { faceData } = body;

    if (!faceData) {
      return errorResponse('Face data is required', 400);
    }

    // Forward to Face ID microservice for verification
    const faceServiceUrl = process.env.FACE_SERVICE_URL || 'http://localhost:8000';
    
    const studentProfile = await prisma.studentProfile.findUnique({
      where: { userId: payload.userId },
    });

    if (!studentProfile) {
      return errorResponse('Student profile not found', 404);
    }

    if (!studentProfile.faceData) {
      return errorResponse('No face registered. Please register your face first.', 400);
    }

    try {
      const verifyResponse = await fetch(`${faceServiceUrl}/verify-face`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          known_face: studentProfile.faceData,
          check_face: faceData,
        }),
      });

      const verifyResult = await verifyResponse.json();

      if (verifyResult.verified) {
        await prisma.studentProfile.update({
          where: { userId: payload.userId },
          data: { faceVerified: true },
        });

        return successResponse({ verified: true, message: 'Face verified successfully' });
      } else {
        return successResponse({ verified: false, message: 'Face verification failed' });
      }
    } catch {
      // If face service is down, block auth to prevent security bypass
      console.error('Face service unavailable');
      return errorResponse('Yuzni tekshirish xizmati vaqtincha ishlamayapti.', 503);
    }
  } catch (error) {
    console.error('Face verify error:', error);
    return errorResponse('Internal server error', 500);
  }
}
