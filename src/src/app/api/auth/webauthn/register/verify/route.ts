import { NextRequest } from 'next/server';
import { verifyRegistrationResponse } from '@simplewebauthn/server';
import type { RegistrationResponseJSON } from '@simplewebauthn/server';
import prisma from '@/lib/db';
import { getWebAuthnConfig } from '@/lib/webauthn';
import { successResponse, errorResponse } from '@/lib/api-response';

/**
 * PUBLIC endpoint — no auth required.
 * Creates a new student account with Face ID credential.
 * Account starts with status: PENDING (needs teacher approval).
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, email, studentId, attestation } = body as {
      name: string;
      email: string;
      studentId?: string;
      attestation: RegistrationResponseJSON;
    };

    if (!name || !email || !attestation) {
      return errorResponse('Name, email, and attestation are required', 400);
    }

    const { rpID, origin } = getWebAuthnConfig();

    // Check if email already exists
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return errorResponse('Bu email allaqachon ro\'yxatdan o\'tgan', 409);
    }

    // Find the stored challenge for this email
    const storedChallenge = await prisma.webAuthnChallenge.findFirst({
      where: {
        userId: email, // We stored email as the identifier
        type: 'register',
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!storedChallenge) {
      return errorResponse('Challenge expired. Please try again.', 400);
    }

    // Verify the attestation
    const verification = await verifyRegistrationResponse({
      response: attestation,
      expectedChallenge: storedChallenge.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: false,
    });

    // Clean up challenge
    await prisma.webAuthnChallenge.delete({ where: { id: storedChallenge.id } });

    if (!verification.verified || !verification.registrationInfo) {
      return errorResponse('Verification failed', 400);
    }

    const { credential, credentialDeviceType } = verification.registrationInfo;

    // Create user + student profile + credential in a transaction
    const user = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          name,
          email,
          username: email, // Use email as username
          password: null,  // Students have NO password — Face ID only
          role: 'STUDENT',
          status: 'PENDING', // Needs teacher approval
        },
      });

      await tx.studentProfile.create({
        data: {
          userId: newUser.id,
          studentId: studentId || null,
        },
      });

      await tx.webAuthnCredential.create({
        data: {
          userId: newUser.id,
          credentialId: credential.id,
          publicKey: Buffer.from(credential.publicKey).toString('base64url'),
          counter: BigInt(credential.counter),
          deviceType: credentialDeviceType,
          transports: attestation.response.transports
            ? JSON.stringify(attestation.response.transports)
            : null,
        },
      });

      return newUser;
    });

    // Log activity
    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: 'STUDENT_REGISTERED',
        details: `New student registered via Face ID: ${name} (${email})`,
      },
    });

    return successResponse({
      message: 'Registration successful. Waiting for teacher approval.',
      userId: user.id,
      status: 'PENDING',
    }, 201);
  } catch (error) {
    console.error('WebAuthn register verify error:', error);
    return errorResponse('Internal server error', 500);
  }
}
