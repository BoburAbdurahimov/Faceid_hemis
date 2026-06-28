'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

type RegistrationStep = 'form' | 'camera' | 'registering' | 'success' | 'error';

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [studentId, setStudentId] = useState('');
  const [step, setStep] = useState<RegistrationStep>('form');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Camera Refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  useEffect(() => {
    if (step === 'camera' && videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [step, stream]);

  const startCamera = useCallback(async () => {
    if (!name.trim() || !email.trim()) {
      setError('Ism va email kiritish shart');
      return;
    }
    setError('');
    
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setStream(mediaStream);
      setStep('camera');
    } catch {
      setError("Kamera ruxsati berilmadi. Face ID ro'yxatdan o'tish uchun kamera zarur.");
    }
  }, [name, email]);

  const captureFaceAndRegister = async () => {
    if (!videoRef.current || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 640;
    canvas.height = 480;
    ctx.drawImage(videoRef.current, 0, 0, 640, 480);

    const faceData = canvas.toDataURL('image/jpeg', 0.8);
    
    // Stop camera
    stream?.getTracks().forEach(t => t.stop());
    setStream(null);
    setStep('registering');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/optical-register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          studentId: studentId.trim() || undefined,
          faceData,
        }),
      });

      const data = await res.json();

      if (data.success) {
        setStep('success');
      } else {
        setError(data.error || 'Server xatoligi');
        setStep('form');
      }
    } catch {
      setError("Tarmoq xatoligi yoki server bilan bog'lanishda muammo");
      setStep('form');
    } finally {
      setLoading(false);
    }
  };

  const cancelCamera = () => {
    stream?.getTracks().forEach(t => t.stop());
    setStream(null);
    setStep('form');
  };

  if (step === 'success') {
    return (
      <div style={{
        minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center',
        justifyContent: 'center', padding: '20px',
      }}>
        <div style={{ width: '100%', maxWidth: '440px', textAlign: 'center' }}>
          <div style={{
            width: '80px', height: '80px', borderRadius: '50%',
            background: 'linear-gradient(135deg, #22c55e, #16a34a)', display: 'flex',
            alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px',
            fontSize: '36px', animation: 'fadeIn 0.4s ease',
          }}>✓</div>
          <h1 style={{
            fontFamily: "'DM Serif Display', serif", fontSize: '24px', fontWeight: 400,
            marginBottom: '12px', color: 'var(--text)',
          }}>Ro&apos;yxatdan muvaffaqiyatli o&apos;tdingiz!</h1>
          <div style={{
            background: 'var(--bg-card)', border: '1px solid var(--border)',
            borderRadius: '16px', padding: '24px', marginBottom: '24px',
          }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
            <p style={{ color: 'var(--text)', fontSize: '15px', fontWeight: 500, marginBottom: '8px' }}>
              O&apos;qituvchi tasdiqlashini kuting
            </p>
            <p style={{ color: 'var(--text-muted)', fontSize: '13px', lineHeight: '1.6' }}>
               Sizning hisobingiz va yuzingiz yaratildi. O&apos;qituvchi hisobingizni tasdiqlaganidan keyin Face ID orqali tizimga kira olasiz.
            </p>
          </div>
          <Link href="/login" style={{
            display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '12px 24px',
            borderRadius: '8px', background: 'var(--bg-card)', border: '1px solid var(--border)',
            color: 'var(--text)', fontWeight: 500, fontSize: '14px', textDecoration: 'none', transition: 'all 0.2s',
          }}>← Kirish sahifasiga qaytish</Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center',
      justifyContent: 'center', padding: '20px',
    }}>
      <div style={{ width: '100%', maxWidth: '420px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ textAlign: 'center', marginBottom: '36px' }}>
          <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: '28px', fontWeight: 400, marginBottom: '8px' }}>
            <span className="gradient-text">EduFlow</span>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
            Talaba ro&apos;yxatdan o&apos;tish (Face ID)
          </p>
        </div>

        <div style={{
          width: '100%', background: 'var(--bg-card)', boxShadow: '0 4px 20px rgba(0,0,0,0.05)',
          border: '1px solid var(--border)', borderRadius: '16px', padding: '28px',
        }}>
          {error && (
            <div style={{
              background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', padding: '12px',
              borderRadius: '8px', marginBottom: '16px', fontSize: '14px', textAlign: 'center',
            }}>{error}</div>
          )}

          {step === 'form' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: 500 }}>
                   To&apos;liq ism *
                </label>
                <input type="text" value={name} onChange={e => setName(e.target.value)} required placeholder="Ism Familiya"
                  style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', outline: 'none', fontSize: '14px' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: 500 }}>Email *</label>
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="student@email.com"
                  style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', outline: 'none', fontSize: '14px' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: 500 }}>
                   Talaba ID raqami
                </label>
                <input type="text" value={studentId} onChange={e => setStudentId(e.target.value)} placeholder="(ixtiyoriy)"
                  style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', outline: 'none', fontSize: '14px' }}
                />
              </div>

              <button type="button" onClick={startCamera} disabled={!name.trim() || !email.trim()}
                style={{
                  width: '100%', padding: '14px', borderRadius: '10px', border: 'none',
                  background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', color: '#fff',
                  fontWeight: 600, fontSize: '15px', cursor: (!name.trim() || !email.trim()) ? 'not-allowed' : 'pointer',
                  opacity: (!name.trim() || !email.trim()) ? 0.6 : 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  gap: '10px', marginTop: '8px', transition: 'all 0.2s',
                }}>
                📷 Kamerani Yoqish va Face ID o&apos;rnatish
              </button>
            </div>
          )}

          {step === 'camera' && (
             <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'center' }}>
               <h3 style={{ fontSize: '16px', fontWeight: 600 }}>Yuzingizni kameraga tuting</h3>
               <div style={{
                 width: '100%', aspectRatio: '4/3', borderRadius: '12px', background: '#000',
                 overflow: 'hidden', position: 'relative'
               }}>
                 <video ref={videoRef} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
                 <canvas ref={canvasRef} style={{ display: 'none' }} />
                 <div style={{
                  position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
                  width: '200px', height: '200px', border: '3px solid rgba(99,102,241,0.5)',
                  borderRadius: '50%', boxShadow: '0 0 20px rgba(99,102,241,0.2)', pointerEvents: 'none'
                }} />
               </div>
               <div style={{ display: 'flex', gap: '10px', width: '100%' }}>
                  <button onClick={cancelCamera} style={{
                    flex: 1, padding: '12px', borderRadius: '8px', border: '1px solid var(--border)',
                    background: 'transparent', color: 'var(--text)', fontWeight: 500, cursor: 'pointer'
                  }}>Bekor qilish</button>
                  <button onClick={captureFaceAndRegister} style={{
                    flex: 1, padding: '12px', borderRadius: '8px', border: 'none',
                    background: 'var(--primary)', color: '#fff', fontWeight: 500, cursor: 'pointer'
                  }}>🔐 Yuzni Saqlash</button>
               </div>
             </div>
          )}

          {step === 'registering' && (
            <div style={{ textAlign: 'center', padding: '32px 0' }}>
              <div style={{
                width: '60px', height: '60px', border: '3px solid var(--border)',
                borderTopColor: '#6366f1', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 20px',
              }} />
              <p style={{ color: 'var(--text)', fontWeight: 500, fontSize: '15px' }}>Serverga saqlanmoqda...</p>
            </div>
          )}
        </div>

        {/* Login link */}
        <div style={{ marginTop: '24px', textAlign: 'center' }}>
          <span style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Hisobingiz bormi?{' '}</span>
          <Link href="/login" style={{ color: '#6366f1', fontWeight: 500, fontSize: '14px', textDecoration: 'none' }}> Kirish </Link>
        </div>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; transform: scale(0.9); } to { opacity: 1; transform: scale(1); } }
      `}</style>
    </div>
  );
}
