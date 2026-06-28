import { NextRequest, NextResponse } from 'next/server';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { authenticateRequest } from '@/lib/auth';

const ALLOWED_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/octet-stream', // fallback when the browser reports no MIME type
];

const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE || '52428800', 10); // 50MB

/**
 * Client-upload token endpoint for Vercel Blob.
 *
 * The browser uploads the file DIRECTLY to Blob storage (see lib/upload-client.ts),
 * so large files no longer hit Vercel's ~4.5 MB serverless body limit. This route
 * only authorizes the request and returns a short-lived upload token.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = (await request.json()) as HandleUploadBody;

    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => {
        // Only teachers and admins may upload.
        const user = await authenticateRequest(request);
        if (!user || (user.role !== 'TEACHER' && user.role !== 'ADMIN')) {
          throw new Error('Unauthorized');
        }
        return {
          allowedContentTypes: ALLOWED_TYPES,
          addRandomSuffix: true,
          maximumSizeInBytes: MAX_FILE_SIZE,
        };
      },
      // Blob calls this via webhook once the upload finishes. We persist the
      // material separately (client -> /api/materials), so nothing to do here.
      onUploadCompleted: async () => {},
    });

    return NextResponse.json(jsonResponse);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Upload failed';
    const status = message === 'Unauthorized' ? 401 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
