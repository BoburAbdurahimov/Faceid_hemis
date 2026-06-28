import { NextRequest } from 'next/server';
import { generateAuthenticationOptions } from '@simplewebauthn/server';
import prisma from '@/lib/db';
import { getWebAuthnConfig, storeChallenge } from '@/lib/webauthn';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  try {
    const { rpID } = getWebAuthnConfig();
    const { searchParams } = new URL(request.url);
    const username = searchParams.get('username');

    let allowCredentials: { id: string; transports?: AuthenticatorTransport[] }[] | undefined;
    let userId: string | undefined;

    if (username) {
      // Find user by username or email
      const user = await prisma.user.findFirst({
        where: {
          OR: [
            { username: username },
            { email: username },
          ],
        },
        select: { id: true },
      });

      if (!user) {
        return errorResponse('User not found', 404);
      }

      userId = user.id;

      // Get user's credentials
      const credentials = await prisma.webAuthnCredential.findMany({
        where: { userId: user.id },
        select: { credentialId: true, transports: true },
      });

      if (credentials.length === 0) {
        return errorResponse('No passkeys registered for this user', 404);
      }

      allowCredentials = credentials.map((cred) => ({
        id: cred.credentialId,
        transports: cred.transports
          ? (JSON.parse(cred.transports) as AuthenticatorTransport[])
          : undefined,
      }));
    }

    const options = await generateAuthenticationOptions({
      rpID,
      allowCredentials,
      userVerification: 'preferred',
    });

    // Store challenge with userId if available
    await storeChallenge(options.challenge, 'login', userId);

    return successResponse(options);
  } catch (error) {
    console.error('WebAuthn login challenge error:', error);
    return errorResponse('Internal server error', 500);
  }
}
