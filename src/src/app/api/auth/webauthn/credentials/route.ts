import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { authenticateRequest } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    if (!user) {
      return errorResponse('Unauthorized', 401);
    }

    const credentials = await prisma.webAuthnCredential.findMany({
      where: { userId: user.userId },
      select: {
        id: true,
        deviceType: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return successResponse(credentials);
  } catch (error) {
    console.error('WebAuthn credentials list error:', error);
    return errorResponse('Internal server error', 500);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    if (!user) {
      return errorResponse('Unauthorized', 401);
    }

    const { searchParams } = new URL(request.url);
    const credentialId = searchParams.get('id');

    if (!credentialId) {
      return errorResponse('Credential ID is required', 400);
    }

    // Verify credential belongs to user
    const credential = await prisma.webAuthnCredential.findFirst({
      where: { id: credentialId, userId: user.userId },
    });

    if (!credential) {
      return errorResponse('Credential not found', 404);
    }

    await prisma.webAuthnCredential.delete({ where: { id: credentialId } });

    return successResponse({ deleted: true });
  } catch (error) {
    console.error('WebAuthn credential delete error:', error);
    return errorResponse('Internal server error', 500);
  }
}
