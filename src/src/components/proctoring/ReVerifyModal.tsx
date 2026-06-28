'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { FaceProctor } from '@/lib/face-proctor';

interface ReVerifyModalProps {
  proctor: FaceProctor;
  onPass: () => void;
  onFail: () => void;
}

export default function ReVerifyModal({ proctor, onPass, onFail }: ReVerifyModalProps) {
  const [countdown, setCountdown] = useState(15);
  const [status, setStatus] = useState<'waiting' | 'checking' | 'passed' | 'failed'>('waiting');
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const checkingRef = useRef(false);

  const doCheck = useCallback(async () => {
    if (checkingRef.current) return;
    checkingRef.current = true;
    setStatus('checking');

    const passed = await proctor.hardReVerify();

    if (passed) {
      setStatus('passed');
      if (intervalRef.current) clearInterval(intervalRef.current);
      setTimeout(() => onPass(), 800);
    } else {
      setStatus('waiting');
      checkingRef.current = false;
    }
  }, [proctor, onPass]);

  useEffect(() => {
    // Check every 3 seconds
    doCheck();
    const checkInterval = setInterval(() => {
      if (status !== 'passed') doCheck();
    }, 3000);

    // Countdown timer
    intervalRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(intervalRef.current!);
          clearInterval(checkInterval);
          onFail();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      clearInterval(checkInterval);
    };
  }, []);

  return (
    <div className="modal-overlay" style={{ zIndex: 60 }}>
      <div className="modal-content reverify-modal" style={{ padding: '36px', maxWidth: '420px', textAlign: 'center' }}>
        {/* Icon */}
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>
          {status === 'passed' ? '✅' : status === 'checking' ? '🔍' : '🛡️'}
        </div>

        {/* Title */}
        <h2 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '8px' }}>
          {status === 'passed' ? 'Tasdiqlandi!' : 'Identifikatsiya tekshiruvi'}
        </h2>

        <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '24px' }}>
          {status === 'passed'
            ? 'Shaxsingiz tasdiqlandi. Imtihon davom etadi.'
            : 'Iltimos, kameraga qarang. Yuzingiz tekshirilmoqda.'}
        </p>

        {/* Countdown Circle */}
        {status !== 'passed' && (
          <div style={{
            width: '80px',
            height: '80px',
            borderRadius: '50%',
            margin: '0 auto 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: countdown <= 5 ? 'rgba(239, 68, 68, 0.1)' : 'var(--bg)',
            border: `3px solid ${countdown <= 5 ? 'var(--red)' : 'var(--border)'}`,
            transition: 'all 0.3s ease',
          }}>
            <span style={{
              fontSize: '28px',
              fontWeight: 800,
              color: countdown <= 5 ? 'var(--red)' : 'var(--text)',
              fontVariantNumeric: 'tabular-nums',
            }}>
              {countdown}
            </span>
          </div>
        )}

        {/* Status text */}
        {status === 'checking' && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            fontSize: '12px',
            color: 'var(--blue)',
          }}>
            <div className="proctor-spinner" style={{ width: '14px', height: '14px', borderWidth: '2px' }} />
            Yuz tekshirilmoqda...
          </div>
        )}

        {status === 'waiting' && countdown > 0 && (
          <p style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            ⏱️ {countdown} soniya ichida tasdiqlang
          </p>
        )}
      </div>
    </div>
  );
}
