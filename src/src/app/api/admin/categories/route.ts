import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';

// GET /api/admin/categories - List material categories
export async function GET(request: NextRequest) {
  try {
    await requireAuth(request); // ANY logged in user can read categories
    const categories = await prisma.materialCategory.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { materials: true } } }
    });
    return successResponse(categories);
  } catch (error) {
    console.error('Get categories error:', error);
    return errorResponse('Internal server error', 500);
  }
}

// POST /api/admin/categories - Create a new category
export async function POST(request: NextRequest) {
  try {
    await requireAuth(request, ['ADMIN']);
    const body = await request.json();
    const { name, color } = body;

    if (!name) return errorResponse('Name is required', 400);

    const category = await prisma.materialCategory.create({
      data: { name, color: color || '#6366f1' }
    });

    return successResponse(category, 201);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') return errorResponse('Unauthorized', 401);
    console.error('Create category error:', error);
    return errorResponse('Internal server error', 500);
  }
}
