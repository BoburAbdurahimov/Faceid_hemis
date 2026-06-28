import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';
import bcrypt from 'bcryptjs';

// PUT /api/admin/teachers/[id] - Update teacher details/password
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAuth(request, ['ADMIN']);
    const { id } = await params;
    const body = await request.json();
    const { name, username, email, password, bio, isActive } = body;

    const dataToUpdate: any = {};
    if (name) dataToUpdate.name = name;
    if (username) dataToUpdate.username = username;
    if (email !== undefined) dataToUpdate.email = email;
    if (password) dataToUpdate.password = await bcrypt.hash(password, 10);
    if (isActive !== undefined) dataToUpdate.isActive = isActive;

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...dataToUpdate,
        teacherProfile: bio !== undefined ? {
          update: { bio }
        } : undefined
      },
      include: { teacherProfile: true }
    });

    return successResponse(updated);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
    console.error('Update teacher error:', error);
    return errorResponse('Internal server error', 500);
  }
}

// DELETE /api/admin/teachers/[id] - Delete teacher
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAuth(request, ['ADMIN']);
    const { id } = await params;
    await prisma.user.delete({ where: { id } });
    return successResponse({ message: 'Teacher deleted successfully' });
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
    console.error('Delete teacher error:', error);
    return errorResponse('Internal server error', 500);
  }
}
