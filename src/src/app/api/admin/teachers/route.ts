import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';
import bcrypt from 'bcryptjs';

// GET /api/admin/teachers - List all teachers
export async function GET(request: NextRequest) {
  try {
    await requireAuth(request, ['ADMIN']);
    const teachers = await prisma.user.findMany({
      where: { role: 'TEACHER' },
      include: {
        teacherProfile: {
          include: {
            groupTeachers: {
              include: {
                group: true,
                subject: true,
              }
            }
          }
        }
      },
      orderBy: { name: 'asc' }
    });
    return successResponse(teachers);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
    console.error('Get teachers error:', error);
    return errorResponse('Internal server error', 500);
  }
}

// POST /api/admin/teachers - Create a new teacher
export async function POST(request: NextRequest) {
  try {
    await requireAuth(request, ['ADMIN']);
    const body = await request.json();
    const { name, username, email, password, bio } = body;

    if (!name || !username || !password) {
      return errorResponse('Ism, username va parol talab qilinadi', 400);
    }

    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ username }, { email: email || undefined }] }
    });

    if (existingUser) {
      return errorResponse('Bunday username yoki email band', 400);
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name,
        username,
        email: email || null,
        password: hashedPassword,
        role: 'TEACHER',
        status: 'VERIFIED',
        teacherProfile: {
          create: { bio: bio || null }
        }
      },
      include: { teacherProfile: true }
    });

    return successResponse(user, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
      if (error.message === 'Forbidden') return errorResponse('Forbidden', 403);
    }
    console.error('Create teacher error:', error);
    return errorResponse('Internal server error', 500);
  }
}
