import { NextResponse } from 'next/server';

/**
 * Keep-warm ping for the face-verification microservice.
 *
 * The service runs on Render's free tier, which sleeps after ~15 min of
 * inactivity and then takes ~20-30s to cold-start. Hitting /health on a
 * schedule keeps it awake so optical face login stays fast.
 *
 * Wired to a Vercel Cron (see vercel.json). It can also be used as the target
 * for any external uptime monitor (cron-job.org, UptimeRobot, etc.).
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET() {
  const faceServiceUrl = process.env.FACE_SERVICE_URL || 'http://localhost:8000';
  const start = Date.now();
  try {
    const res = await fetch(`${faceServiceUrl}/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(55_000),
    });
    return NextResponse.json({
      ok: res.ok,
      status: res.status,
      ms: Date.now() - start,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : 'unknown', ms: Date.now() - start },
      { status: 502 }
    );
  }
}
