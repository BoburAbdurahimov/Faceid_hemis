import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, email, studentId, faceData } = body;

    if (!name || !email || !faceData) {
      return errorResponse('Barcha maydonlarni to\'ldiring', 400);
    }

    // Check if the email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      if (existingUser.role !== 'STUDENT') {
        return errorResponse('Bu email boshqa rol uchun band', 400);
      }
      return errorResponse('Bu email ro\'yxatdan o\'tgan', 400);
    }

    // Create a new PENDING user and their StudentProfile containing the faceData
    const newUser = await prisma.user.create({
      data: {
        email,
        name,
        username: email,
        role: 'STUDENT',
        status: 'PENDING',
        studentProfile: {
          create: {
            studentId,
            faceData,
            faceVerified: false, 
          },
        },
      },
    });

    return successResponse({
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        status: newUser.status,
      },
      message: 'Muvaffaqiyatli ro\'yxatdan o\'tdingiz. O\'qituvchi tasdig\'ini kuting!',
    });

  } catch (error) {
    console.error('Optical face registration error:', error);
    return errorResponse('Server xatoligi yuz berdi', 500);
  }
}
