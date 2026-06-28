import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { comparePassword, generateToken, createSession } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

/**
 * POST /api/auth/login
 * Password-based login — TEACHERS ONLY.
 * Students must use Face ID via /api/auth/webauthn/login/*.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password, role } = body;

    // Teachers and admins log in with a password; students must use Face ID.
    if (role !== 'TEACHER' && role !== 'ADMIN') {
      return errorResponse('Students must use Face ID to login', 400);
    }

    if (!password || !email) {
      return errorResponse('Email and password are required', 400);
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        teacherProfile: true,
      },
    });

    if (!user) {
      return errorResponse('Invalid credentials', 401);
    }

    if (user.role !== 'TEACHER' && user.role !== 'ADMIN') {
      return errorResponse('Invalid role for this account', 401);
    }

    if (!user.password) {
      return errorResponse('Invalid credentials', 401);
    }

    const isValidPassword = await comparePassword(password, user.password);
    if (!isValidPassword) {
      return errorResponse('Invalid credentials', 401);
    }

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
        details: `${user.role === 'ADMIN' ? 'Admin' : 'Teacher'} logged in with password`,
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
    console.error('Login error:', error);
    return errorResponse('Internal server error', 500);
  }
}
