'use client';

import { useEffect, useRef, useState } from 'react';
import { FaceProctor } from '@/lib/face-proctor';

interface FaceEnrollmentProps {
  examId: string;
  proctor: FaceProctor;
  onComplete: () => void;
  onFail: () => void;
}

export default function FaceEnrollment({ examId, proctor, onComplete, onFail }: FaceEnrollmentProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<'loading' | 'camera' | 'scanning' | 'success' | 'error'>('loading');
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      try {
        // Load models
        setStatus('loading');
        await proctor.loadModels();
        if (cancelled) return;

        // Start camera
        setStatus('camera');
        const stream = await proctor.startCamera();
        if (cancelled) return;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          proctor.setVideoElement(videoRef.current);
        }

        // Short delay for camera warmup
        await new Promise((r) => setTimeout(r, 1500));
        if (cancelled) return;

        // Enroll
        setStatus('scanning');
        const success = await proctor.enrollFace(examId, (frame) => {
          setProgress(frame);
        });

        if (cancelled) return;

        if (success) {
          setStatus('success');
          setTimeout(() => {
            if (!cancelled) onComplete();
          }, 1200);
        } else {
          setStatus('error');
          setErrorMsg('Yuzingiz aniqlanmadi. Iltimos, kamerangiz oldida to\'g\'ri o\'tiring va qayta urinib ko\'ring.');
        }
      } catch (err) {
        if (!cancelled) {
          setStatus('error');
          setErrorMsg(
            err instanceof Error && err.message.includes('Camera')
              ? 'Kamera ruxsati berilmadi. Imtihonni boshlash uchun kamera ruxsati kerak.'
              : 'Yuz aniqlash tizimini yuklashda xato. Sahifani qayta yuklang.'
          );
        }
      }
    };

    init();
    return () => { cancelled = true; };
  }, []);

  const handleRetry = async () => {
    setStatus('loading');
    setProgress(0);
    setErrorMsg('');

    try {
      await proctor.loadModels();
      setStatus('camera');

      // Always retry camera fresh
      const stream = await proctor.retryCamera();
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        proctor.setVideoElement(videoRef.current);
      }

      await new Promise((r) => setTimeout(r, 1500));

      setStatus('scanning');
      const success = await proctor.enrollFace(examId, (frame) => {
        setProgress(frame);
      });

      if (success) {
        setStatus('success');
        setTimeout(() => onComplete(), 1200);
      } else {
        setStatus('error');
        setErrorMsg('Yuzingiz aniqlanmadi. Yoritishni tekshiring va qayta urinib ko\'ring.');
      }
    } catch {
      setStatus('error');
      setErrorMsg('Xatolik yuz berdi. Sahifani qayta yuklang.');
    }
  };

  const handleCameraFallback = async () => {
    setStatus('camera');
    setErrorMsg('');
    try {
      const stream = await proctor.retryCamera();
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        proctor.setVideoElement(videoRef.current);
      }
      // After camera retry, start scanning
      await new Promise((r) => setTimeout(r, 1500));
      setStatus('scanning');
      const success = await proctor.enrollFace(examId, (frame) => {
        setProgress(frame);
      });
      if (success) {
        setStatus('success');
        setTimeout(() => onComplete(), 1200);
      } else {
        setStatus('error');
        setErrorMsg('Yuzingiz aniqlanmadi. Qayta urinib ko\'ring.');
      }
    } catch {
      setStatus('error');
      setErrorMsg('Kamera ishlamayapti. Brauzer sozlamalaridan kamera ruxsatini tekshiring.');
    }
  };

  return (
    <div className="proctor-overlay">
      <div className="proctor-enrollment-card">
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <div style={{ fontSize: '40px', marginBottom: '12px' }}>
            {status === 'loading' ? '⏳' : status === 'success' ? '✅' : status === 'error' ? '❌' : '📸'}
          </div>
          <h2 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '6px' }}>
            {status === 'loading' && 'AI modellari yuklanmoqda...'}
            {status === 'camera' && 'Kamera tayyorlanmoqda...'}
            {status === 'scanning' && 'Yuzingiz skanlanmoqda...'}
            {status === 'success' && 'Identifikatsiya muvaffaqiyatli!'}
            {status === 'error' && 'Xatolik yuz berdi'}
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            {status === 'loading' && 'Yuz aniqlash tizimi yuklanmoqda, biroz kuting...'}
            {status === 'camera' && 'Kamerangizga ruxsat bering'}
            {status === 'scanning' && `Kadrlangan: ${progress}/3 — kameraga qarang`}
            {status === 'success' && 'Imtihon boshlanadi...'}
            {status === 'error' && errorMsg}
          </p>
        </div>

        {/* Camera Preview */}
        <div style={{
          position: 'relative',
          width: '280px',
          height: '210px',
          margin: '0 auto 24px',
          borderRadius: '16px',
          overflow: 'hidden',
          background: '#000',
          border: `3px solid ${status === 'success' ? 'var(--green)' : status === 'error' ? 'var(--red)' : status === 'scanning' ? 'var(--blue)' : 'var(--border)'}`,
          transition: 'border-color 0.3s ease',
        }}>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: 'scaleX(-1)',
            }}
          />

          {/* Scanning overlay */}
          {status === 'scanning' && (
            <div style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(59, 130, 246, 0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <div className="scan-line" />
            </div>
          )}

          {/* Success checkmark */}
          {status === 'success' && (
            <div style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(34, 197, 94, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '48px',
            }}>
              ✅
            </div>
          )}
        </div>

        {/* Progress bar */}
        {status === 'scanning' && (
          <div style={{ marginBottom: '20px' }}>
            <div className="progress-bar" style={{ height: '6px' }}>
              <div className="progress-bar-fill" style={{ width: `${(progress / 3) * 100}%`, background: 'var(--blue)' }} />
            </div>
          </div>
        )}

        {/* Loading spinner */}
        {status === 'loading' && (
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px' }}>
            <div className="proctor-spinner" />
          </div>
        )}

        {/* Error actions */}
        {status === 'error' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button className="btn btn-primary" onClick={handleRetry}>
                🔄 Qayta urinish
              </button>
              <button className="btn btn-secondary" onClick={onFail}>
                ← Orqaga qaytish
              </button>
            </div>
            <button
              onClick={handleCameraFallback}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--blue)',
                fontSize: '12px',
                cursor: 'pointer',
                textDecoration: 'underline',
                padding: '4px',
              }}
            >
              📷 Kamera ishlamayaptimi? Bu yerni bosing
            </button>
          </div>
        )}

        {/* Camera fallback link during camera phase */}
        {status === 'camera' && (
          <div style={{ textAlign: 'center' }}>
            <button
              onClick={handleCameraFallback}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--blue)',
                fontSize: '12px',
                cursor: 'pointer',
                textDecoration: 'underline',
                padding: '4px',
              }}
            >
              📷 Kamera ishlamayaptimi? Bu yerni bosing
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
