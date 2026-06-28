'use client';

import { useEffect, useRef } from 'react';

interface CameraPreviewProps {
  stream: MediaStream | null;
  hasViolation?: boolean;
}

export default function CameraPreview({ stream, hasViolation }: CameraPreviewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
    }
  }, [stream]);

  if (!stream) return null;

  return (
    <div
      className={`camera-preview ${hasViolation ? 'camera-preview-violation' : ''}`}
      title="Proktoring kamerasi"
    >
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
          borderRadius: '10px',
        }}
      />
      <div className="camera-preview-dot" />
    </div>
  );
}
