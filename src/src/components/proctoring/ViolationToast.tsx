'use client';

import { useEffect, useState } from 'react';
import type { Violation } from '@/lib/face-proctor';

interface ViolationToastProps {
  violation: Violation | null;
  onDismiss: () => void;
}

const violationLabels: Record<Violation['type'], string> = {
  FACE_MISMATCH: '⚠️ Yuz mos kelmadi',
  NO_FACE: '⚠️ Yuz aniqlanmadi',
  MULTIPLE_FACES: '🚨 Bir nechta yuz aniqlandi!',
  TAB_SWITCH: '⚠️ Sahifadan chiqish aniqlandi',
  BLOCKED_KEY: '⚠️ Taqiqlangan tugma bosildi',
  RIGHT_CLICK: '⚠️ O\'ng tugma bosildi',
  REVERIFY_FAIL: '⚠️ Qayta tekshiruvdan o\'tilmadi',
  REVERIFY_TIMEOUT: '⚠️ Tekshiruv vaqti tugadi',
};

export default function ViolationToast({ violation, onDismiss }: ViolationToastProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (violation) {
      setVisible(true);
      const timer = setTimeout(() => {
        setVisible(false);
        setTimeout(onDismiss, 300);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [violation]);

  if (!violation || !visible) return null;

  const isCritical = violation.severity === 'CRITICAL';

  return (
    <div
      className={`toast ${isCritical ? 'toast-error' : 'toast-warning'}`}
      style={{
        bottom: '130px', // above camera preview
        right: '24px',
        maxWidth: '320px',
        animation: 'fadeIn 0.2s ease',
        zIndex: 55,
      }}
    >
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600, fontSize: '13px', marginBottom: '2px' }}>
          {violationLabels[violation.type] || '⚠️ Qoidabuzarlik'}
        </div>
        <div style={{ fontSize: '11px', opacity: 0.8 }}>
          {isCritical ? 'Jiddiy qoidabuzarlik qayd etildi.' : 'Ogohlantirish qayd etildi.'}
        </div>
      </div>
      <button
        onClick={() => {
          setVisible(false);
          onDismiss();
        }}
        style={{
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          fontSize: '16px',
          color: 'inherit',
          padding: '4px',
          lineHeight: 1,
          opacity: 0.7,
        }}
      >
        ✕
      </button>
    </div>
  );
}
