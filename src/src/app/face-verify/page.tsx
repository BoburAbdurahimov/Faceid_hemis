'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';

export default function FaceVerifyPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<'idle' | 'camera' | 'capturing' | 'verifying' | 'success' | 'failed'>('idle');
  const [message, setMessage] = useState('');
  const router = useRouter();
  const { user, setNeedsFaceVerification } = useAuthStore();

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const startCamera = useCallback(async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setStream(mediaStream);
      setStatus('camera');
    } catch {
      setMessage('Kamera ruxsati berilmadi');
      setStatus('failed');
    }
  }, []);

  const captureAndVerify = async () => {
    if (!videoRef.current || !canvasRef.current) return;

    setStatus('capturing');
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 640;
    canvas.height = 480;
    ctx.drawImage(videoRef.current, 0, 0, 640, 480);

    const faceData = canvas.toDataURL('image/jpeg', 0.8);

    setStatus('verifying');
    setMessage('Yuz tasdiqlanmoqda...');

    try {
      // Check if face is registered, if not register it
      const isRegistered = user?.studentProfile?.faceVerified;

      const endpoint = isRegistered ? '/api/auth/face-verify' : '/api/auth/face-register';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ faceData }),
      });

      const data = await res.json();

      if (data.success && (data.data.verified || data.data.message?.includes('success') || data.data.message?.includes('saved'))) {
        setStatus('success');
        setMessage('✅ Yuz tasdiqlandi!');
        setNeedsFaceVerification(false);

        // Stop camera
        stream?.getTracks().forEach(t => t.stop());

        setTimeout(() => router.push('/dashboard'), 1500);
      } else {
        setStatus('failed');
        setMessage('❌ Yuz tasdiqlanmadi. Qaytadan urining.');
      }
    } catch {
      setStatus('failed');
      setMessage('❌ Xatolik yuz berdi');
    }
  };

  const skipVerification = () => {
    setNeedsFaceVerification(false);
    stream?.getTracks().forEach(t => t.stop());
    router.push('/dashboard');
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg)', padding: '20px',
    }}>
      <div className="animate-fade-in" style={{ textAlign: 'center', maxWidth: '500px', width: '100%' }}>
        <div style={{
          width: '70px', height: '70px', borderRadius: '20px',
          background: 'linear-gradient(135deg, #6366f1, #06b6d4)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '32px', margin: '0 auto 20px',
          boxShadow: '0 8px 24px rgba(99,102,241,0.3)',
        }}>🔐</div>

        <h1 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '8px' }}>FaceID Tasdiqlash</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '24px', fontSize: '14px' }}>
          Xavfsizlik uchun yuzingizni kamera orqali tasdiqlang
        </p>

        <div className="card" style={{ padding: '24px', overflow: 'hidden' }}>
          <div style={{
            width: '100%', aspectRatio: '4/3', borderRadius: 'var(--radius-sm)',
            background: '#000', marginBottom: '16px', overflow: 'hidden',
            position: 'relative',
          }}>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }}
            />
            <canvas ref={canvasRef} style={{ display: 'none' }} />

            {status === 'idle' && (
              <div style={{
                position: 'absolute', inset: 0, display: 'flex', alignItems: 'center',
                justifyContent: 'center', background: 'var(--bg-card)',
              }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '48px', marginBottom: '12px' }}>📷</div>
                  <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Kamerani yoqing</p>
                </div>
              </div>
            )}

            {(status === 'capturing' || status === 'verifying') && (
              <div style={{
                position: 'absolute', inset: 0, display: 'flex', alignItems: 'center',
                justifyContent: 'center', background: 'rgba(0,0,0,0.5)',
              }}>
                <div style={{
                  width: '60px', height: '60px', border: '3px solid rgba(255,255,255,0.3)',
                  borderTopColor: 'white', borderRadius: '50%', animation: 'spin 0.8s linear infinite',
                }} />
              </div>
            )}

            {status === 'camera' && (
              <div style={{
                position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
                width: '200px', height: '200px', border: '3px solid rgba(99,102,241,0.5)',
                borderRadius: '50%', boxShadow: '0 0 20px rgba(99,102,241,0.2)',
              }} />
            )}
          </div>

          {message && (
            <div style={{
              padding: '10px', borderRadius: 'var(--radius-sm)', marginBottom: '16px',
              background: status === 'success' ? 'rgba(16,185,129,0.1)' : status === 'failed' ? 'rgba(239,68,68,0.1)' : 'rgba(99,102,241,0.1)',
              color: status === 'success' ? 'var(--success)' : status === 'failed' ? 'var(--error)' : 'var(--primary)',
              fontSize: '14px', fontWeight: 500,
            }}>
              {message}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {status === 'idle' && (
              <button className="btn btn-primary" onClick={startCamera} style={{ width: '100%' }}>
                📷 Kamerani yoqish
              </button>
            )}
            {status === 'camera' && (
              <button className="btn btn-primary" onClick={captureAndVerify} style={{ width: '100%' }}>
                🔐 Yuzni tasdiqlash
              </button>
            )}
            {status === 'failed' && (
              <button className="btn btn-primary" onClick={captureAndVerify} style={{ width: '100%' }}>
                🔄 Qaytadan urinish
              </button>
            )}
            <button className="btn btn-ghost" onClick={skipVerification} style={{ fontSize: '13px' }}>
              O&apos;tkazib yuborish →
            </button>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
