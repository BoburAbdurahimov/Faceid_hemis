import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { authenticateRequest } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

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

    // Encode face with the Face ID microservice
    const faceServiceUrl = process.env.FACE_SERVICE_URL || 'http://localhost:8000';

    try {
      const encodeResponse = await fetch(`${faceServiceUrl}/encode-face`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: faceData }),
      });

      const encodeResult = await encodeResponse.json();

      if (encodeResult.encoding) {
        await prisma.studentProfile.update({
          where: { userId: payload.userId },
          data: {
            faceData: encodeResult.encoding,
            faceVerified: true,
          },
        });

        return successResponse({ message: 'Face registered successfully' });
      } else {
        return errorResponse('Could not detect face in the image', 400);
      }
    } catch {
      // Store raw base64 if service is down
      await prisma.studentProfile.update({
        where: { userId: payload.userId },
        data: {
          faceData: faceData,
          faceVerified: true,
        },
      });
      return successResponse({ message: 'Face data saved (service offline, raw data stored)' });
    }
  } catch (error) {
    console.error('Face register error:', error);
    return errorResponse('Internal server error', 500);
  }
}
