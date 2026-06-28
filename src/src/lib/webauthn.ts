import prisma from './db';

export function getWebAuthnConfig() {
  return {
    rpID: process.env.WEBAUTHN_RP_ID || 'localhost',
    rpName: process.env.WEBAUTHN_RP_NAME || 'EduFlow',
    origin: process.env.WEBAUTHN_ORIGIN || 'http://localhost:3000',
  };
}

/**
 * Store a WebAuthn challenge in the database with a 5-minute TTL.
 * Cleans up any expired challenges for the same user/type first.
 */
export async function storeChallenge(
  challenge: string,
  type: 'register' | 'login',
  userId?: string
): Promise<void> {
  // Clean up expired challenges
  await prisma.webAuthnChallenge.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });

  // Also clean up old challenges for this user+type
  if (userId) {
    await prisma.webAuthnChallenge.deleteMany({
      where: { userId, type },
    });
  }

  const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

  await prisma.webAuthnChallenge.create({
    data: {
      challenge,
      type,
      userId: userId || null,
      expiresAt,
    },
  });
}

/**
 * Retrieve and delete a stored challenge. Returns null if expired or not found.
 */
export async function consumeChallenge(
  challenge: string,
  type: 'register' | 'login'
): Promise<{ userId: string | null } | null> {
  const stored = await prisma.webAuthnChallenge.findUnique({
    where: { challenge },
  });

  if (!stored || stored.type !== type || stored.expiresAt < new Date()) {
    if (stored) {
      await prisma.webAuthnChallenge.delete({ where: { id: stored.id } });
    }
    return null;
  }

  await prisma.webAuthnChallenge.delete({ where: { id: stored.id } });

  return { userId: stored.userId };
}
