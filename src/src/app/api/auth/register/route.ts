import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { hashPassword } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, email, username, password, role } = body;

    if (!name || !password || !role) {
      return errorResponse('Name, password, and role are required', 400);
    }

    if (role === 'TEACHER' && !email) {
      return errorResponse('Email is required for teachers', 400);
    }

    if (role === 'STUDENT' && !username) {
      return errorResponse('Username is required for students', 400);
    }

    // Check existing
    if (email) {
      const existingEmail = await prisma.user.findUnique({ where: { email } });
      if (existingEmail) return errorResponse('Email already in use', 409);
    }
    if (username) {
      const existingUsername = await prisma.user.findUnique({ where: { username } });
      if (existingUsername) return errorResponse('Username already taken', 409);
    }

    const hashedPassword = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        name,
        email: email || null,
        username: username || null,
        password: hashedPassword,
        role,
        ...(role === 'TEACHER'
          ? { teacherProfile: { create: {} } }
          : { studentProfile: { create: {} } }),
      },
      include: {
        studentProfile: true,
        teacherProfile: true,
      },
    });

    const { password: _, ...userWithoutPassword } = user;
    return successResponse(userWithoutPassword, 201);
  } catch (error) {
    console.error('Register error:', error);
    return errorResponse('Internal server error', 500);
  }
}
