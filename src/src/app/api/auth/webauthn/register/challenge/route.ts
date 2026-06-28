import { NextRequest } from 'next/server';
import { generateRegistrationOptions } from '@simplewebauthn/server';
import prisma from '@/lib/db';
import { getWebAuthnConfig, storeChallenge } from '@/lib/webauthn';
import { successResponse, errorResponse } from '@/lib/api-response';

/**
 * PUBLIC endpoint — no auth required.
 * Students call this when registering a new account.
 * Accepts user context via query params to link the challenge.
 */
export async function GET(request: NextRequest) {
  try {
    const { rpID, rpName } = getWebAuthnConfig();
    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email');
    const name = searchParams.get('name') || 'Student';

    if (!email) {
      return errorResponse('Email is required', 400);
    }

    // Check if email already exists
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return errorResponse('Bu email allaqachon ro\'yxatdan o\'tgan', 409);
    }

    const options = await generateRegistrationOptions({
      rpName,
      rpID,
      userName: email,
      userDisplayName: name,
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
      attestationType: 'none',
    });

    // Store challenge with email as identifier (no userId yet)
    await storeChallenge(options.challenge, 'register', email);

    return successResponse(options);
  } catch (error) {
    console.error('WebAuthn register challenge error:', error);
    return errorResponse('Internal server error', 500);
  }
}
