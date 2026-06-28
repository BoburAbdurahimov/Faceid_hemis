import { upload } from '@vercel/blob/client';

export interface UploadedFile {
  url: string;
  fileName: string;
  fileType: string;
  fileSize: number;
}

/**
 * Upload a file straight from the browser to Vercel Blob storage.
 *
 * This bypasses the Next.js serverless function, which on Vercel caps request
 * bodies at ~4.5 MB (the old approach of POSTing FormData to /api/upload failed
 * on larger files with a 413 "Request Entity Too Large"). The server route at
 * /api/upload only mints a short-lived client token and authorizes the user.
 */
export async function uploadFile(file: File): Promise<UploadedFile> {
  const contentType = file.type || 'application/octet-stream';
  const blob = await upload(file.name, file, {
    access: 'public',
    handleUploadUrl: '/api/upload',
    contentType,
  });
  return {
    url: blob.url,
    fileName: file.name,
    fileType: contentType,
    fileSize: file.size,
  };
}
