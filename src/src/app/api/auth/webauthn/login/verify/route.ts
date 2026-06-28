import { NextRequest } from 'next/server';
import { verifyAuthenticationResponse } from '@simplewebauthn/server';
import type { AuthenticationResponseJSON } from '@simplewebauthn/server';
import prisma from '@/lib/db';
import { generateToken, createSession } from '@/lib/auth';
import { getWebAuthnConfig } from '@/lib/webauthn';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function POST(request: NextRequest) {
  try {
    const body: AuthenticationResponseJSON = await request.json();
    const { rpID, origin } = getWebAuthnConfig();

    // Find the credential by credentialId
    const credential = await prisma.webAuthnCredential.findUnique({
      where: { credentialId: body.id },
      include: {
        user: {
          include: {
            studentProfile: { include: { group: true } },
            teacherProfile: true,
          },
        },
      },
    });

    if (!credential) {
      return errorResponse('Credential not found', 404);
    }

    const user = credential.user;

    // ━━━ STATUS CHECK: Block login for non-verified students ━━━
    if (user.role === 'STUDENT') {
      if (user.status === 'PENDING') {
        return errorResponse(
          'Sizning hisobingiz hali tasdiqlanmagan. O\'qituvchi tasdiqlashini kuting.',
          403
        );
      }
      if (user.status === 'REJECTED') {
        return errorResponse(
          'Sizning ro\'yxatdan o\'tishingiz rad etilgan. O\'qituvchingiz bilan bog\'laning.',
          403
        );
      }
    }

    // Find the stored challenge
    const storedChallenge = await prisma.webAuthnChallenge.findFirst({
      where: {
        type: 'login',
        expiresAt: { gt: new Date() },
        OR: [
          { userId: credential.userId },
          { userId: null },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!storedChallenge) {
      return errorResponse('Challenge expired or not found. Please try again.', 400);
    }

    // Reconstruct public key
    const publicKeyBytes = new Uint8Array(
      Buffer.from(credential.publicKey, 'base64url')
    );

    const verification = await verifyAuthenticationResponse({
      response: body,
      expectedChallenge: storedChallenge.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      credential: {
        id: credential.credentialId,
        publicKey: publicKeyBytes,
        counter: Number(credential.counter),
        transports: credential.transports
          ? (JSON.parse(credential.transports) as AuthenticatorTransport[])
          : undefined,
      },
      requireUserVerification: false,
    });

    // Clean up challenge
    await prisma.webAuthnChallenge.delete({ where: { id: storedChallenge.id } });

    if (!verification.verified) {
      return errorResponse('Authentication failed', 401);
    }

    // Update counter for replay protection
    await prisma.webAuthnCredential.update({
      where: { id: credential.id },
      data: { counter: BigInt(verification.authenticationInfo.newCounter) },
    });

    // Generate JWT and create session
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

    // Daily login streak for students
    if (user.role === 'STUDENT') {
      const studentProfile = await prisma.studentProfile.findUnique({
        where: { userId: user.id },
      });

      if (studentProfile) {
        const now = new Date();
        const lastLogin = studentProfile.lastDailyLogin;
        if (!lastLogin || now.toDateString() !== lastLogin.toDateString()) {
          const yesterday = new Date(now);
          yesterday.setDate(yesterday.getDate() - 1);
          const isConsecutive = lastLogin && lastLogin.toDateString() === yesterday.toDateString();

          await prisma.studentProfile.update({
            where: { id: studentProfile.id },
            data: {
              stars: { increment: 1 },
              streak: isConsecutive ? { increment: 1 } : 1,
              lastDailyLogin: now,
            },
          });
        }
      }
    }

    // Log activity
    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: 'WEBAUTHN_LOGIN',
        details: 'User logged in via Face ID',
      },
    });

    const { password: _, ...userWithoutPassword } = user;

    const response = successResponse({
      user: userWithoutPassword,
      token,
      needsFaceVerification: false,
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
    console.error('WebAuthn login verify error:', error);
    return errorResponse('Internal server error', 500);
  }
}
