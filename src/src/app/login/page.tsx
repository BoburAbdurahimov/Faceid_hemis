'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/store/auth-store';

export default function LoginPage() {
  const router = useRouter();
  const { login: teacherLogin, isLoading: teacherLoading } = useAuthStore();
  const [role, setRole] = useState<'STUDENT' | 'TEACHER' | 'ADMIN'>('STUDENT');

  // Teacher fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Student optical fields
  const [studentEmail, setStudentEmail] = useState('');
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'pending' | 'rejected' | 'success'; text: string } | null>(null);
  
  // Optical Camera Flow state
  const [studentStep, setStudentStep] = useState<'form' | 'camera' | 'verifying'>('form');
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  // Clear errors when switching role
  const handleRoleChange = (r: 'STUDENT' | 'TEACHER' | 'ADMIN') => {
    setRole(r);
    setError('');
    setStatusMessage(null);
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      setStream(null);
    }
    setStudentStep('form');
  };

  // Ensure stream gets attached to video once element is mounted
  useEffect(() => {
    if (studentStep === 'camera' && videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [studentStep, stream]);

  const startStudentCamera = useCallback(async () => {
    if (!studentEmail.trim()) {
      setError('Email kiriting');
      return;
    }
    setError('');
    setStatusMessage(null);
    
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setStream(mediaStream);
      setStudentStep('camera');
    } catch {
      setError("Kamera ruxsati berilmadi. Tizimga kirish uchun kamera zarur.");
    }
  }, [studentEmail]);

  const captureAndLogin = async () => {
    if (!videoRef.current || !canvasRef.current || !studentEmail) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 640;
    canvas.height = 480;
    ctx.drawImage(videoRef.current, 0, 0, 640, 480);

    const faceData = canvas.toDataURL('image/jpeg', 0.8);
    
    stream?.getTracks().forEach((t) => t.stop());
    setStream(null);
    setStudentStep('verifying');

    try {
      const verifyRes = await fetch('/api/auth/optical-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: studentEmail.trim(), faceData }),
      });
      
      const verifyData = await verifyRes.json();

      if (verifyData.success) {
        // Success
        useAuthStore.getState().setUser(verifyData.data.user);
        setStatusMessage({ type: 'success', text: '✅ Kirish tasdiqlandi' });
        setTimeout(() => router.push('/dashboard'), 800);
      } else {
        if (verifyRes.status === 403) {
          const msg = verifyData.error || '';
          if (msg.includes('tasdiqlanmagan') || msg.includes('pending')) {
            setStatusMessage({ type: 'pending', text: "Sizning hisobingiz hali tasdiqlanmagan. O'qituvchi tasdiqlashini kuting." });
          } else if (msg.includes('rad etilgan') || msg.includes('rejected')) {
            setStatusMessage({ type: 'rejected', text: "Sizning ro'yxatdan o'tishingiz rad etilgan. O'qituvchingiz bilan bog'laning." });
          } else {
            setError(msg);
          }
        } else {
           setError(verifyData.error || 'Yuz mos kelmadi');
        }
        setStudentStep('form');
      }
    } catch {
      setError("Tarmoq xatoligi yoki biometrik tekshiruv vaqtincha ishlamayapti");
      setStudentStep('form');
    }
  };

  const cancelStudentCamera = () => {
    stream?.getTracks().forEach((t) => t.stop());
    setStream(null);
    setStudentStep('form');
  };

  // Teacher password login
  const handleTeacherLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const success = await teacherLogin({
      role,
      email,
      password,
    });

    if (success) {
      router.push('/dashboard');
    } else {
      setError("Email yoki parol noto'g'ri");
    }
  };

  return (
    <div style={{
      minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px',
    }}>
      <div style={{ width: '100%', maxWidth: '420px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>

        <div style={{ textAlign: 'center', marginBottom: '36px' }}>
          <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: '28px', fontWeight: 400, marginBottom: '8px' }}>
            <span className="gradient-text">EduFlow</span>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Tizimga kirish</p>
        </div>

        <div style={{
          width: '100%', background: 'var(--bg-card)', boxShadow: '0 4px 20px rgba(0,0,0,0.05)',
          border: '1px solid var(--border)', borderRadius: '16px', padding: '24px',
        }}>
          {/* Role Selection */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
            {(['STUDENT', 'TEACHER', 'ADMIN'] as const).map((r) => (
              <button key={r} type="button" onClick={() => handleRoleChange(r)} style={{
                flex: 1, padding: '10px', borderRadius: '8px', border: `1px solid ${role === r ? 'var(--primary)' : 'var(--border)'}`,
                background: role === r ? 'rgba(99, 102, 241, 0.1)' : 'transparent', color: role === r ? '#6366f1' : 'var(--text-secondary)',
                cursor: 'pointer', fontWeight: role === r ? 600 : 400, transition: 'all 0.2s', fontSize: '13px',
              }}>
                {r === 'STUDENT' ? '🎓 Talaba' : r === 'TEACHER' ? '👨‍🏫 O\'qituvchi' : '🛡️ Admin'}
              </button>
            ))}
          </div>

          {/* Status messages */}
          {statusMessage && (
            <div style={{
              padding: '16px', borderRadius: '10px', marginBottom: '16px',
              background: statusMessage.type === 'pending' ? 'var(--amber-bg)' : statusMessage.type === 'success' ? '#dcfce7' : 'var(--red-bg)',
               border: `1px solid ${statusMessage.type === 'pending' ? 'rgba(217,119,6,0.2)' : statusMessage.type === 'success' ? '#22c55e' : 'rgba(239,68,68,0.2)'}`,
              textAlign: 'center',
            }}>
              <div style={{ fontSize: '28px', marginBottom: '8px' }}>
                {statusMessage.type === 'pending' ? '⏳' : statusMessage.type === 'success' ? '✅' : '❌'}
              </div>
              <p style={{
                color: statusMessage.type === 'pending' ? 'var(--amber)' : statusMessage.type === 'success' ? '#15803d' : 'var(--red)',
                fontSize: '14px', fontWeight: 500, lineHeight: '1.5',
              }}>
                {statusMessage.text}
              </p>
            </div>
          )}

          {/* Error */}
          {error && !statusMessage && (
            <div style={{
              background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', padding: '12px',
              borderRadius: '8px', marginBottom: '16px', fontSize: '14px', textAlign: 'center',
            }}>
              {error}
            </div>
          )}

          {/* ═══ STUDENT: Optical Face ID ═══ */}
          {role === 'STUDENT' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {studentStep === 'form' && (
                <>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: 500 }}>Email</label>
                    <input type="email" value={studentEmail} onChange={(e) => setStudentEmail(e.target.value)} placeholder="student@example.com"
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); startStudentCamera(); } }}
                      style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', outline: 'none', fontSize: '14px' }}
                    />
                  </div>

                  <button type="button" onClick={startStudentCamera} disabled={!studentEmail.trim()}
                    style={{
                      width: '100%', padding: '14px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                      color: '#fff', fontWeight: 600, fontSize: '15px', cursor: !studentEmail.trim() ? 'not-allowed' : 'pointer',
                      opacity: !studentEmail.trim() ? 0.6 : 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', transition: 'all 0.2s',
                    }}>
                    📷 Face ID - Kamerani Yoqish
                  </button>
                </>
              )}

              {studentStep === 'camera' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'center' }}>
                  <h3 style={{ fontSize: '15px', fontWeight: 600 }}>Kameraga qarang</h3>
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
                     <button onClick={cancelStudentCamera} style={{
                       flex: 1, padding: '12px', borderRadius: '8px', border: '1px solid var(--border)',
                       background: 'transparent', color: 'var(--text)', fontWeight: 500, cursor: 'pointer'
                     }}>Bekor qilish</button>
                     <button onClick={captureAndLogin} style={{
                       flex: 1, padding: '12px', borderRadius: '8px', border: 'none',
                       background: 'var(--primary)', color: '#fff', fontWeight: 500, cursor: 'pointer'
                     }}>🔐 Kirish (Tekshirish)</button>
                  </div>
                </div>
              )}

              {studentStep === 'verifying' && (
                <div style={{ textAlign: 'center', padding: '32px 0' }}>
                   <div style={{
                     width: '50px', height: '50px', border: '3px solid var(--border)',
                     borderTopColor: '#6366f1', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 16px',
                   }} />
                   <p style={{ color: 'var(--text)', fontWeight: 500, fontSize: '15px' }}>Face ID tekshirilmoqda...</p>
                </div>
              )}
            </div>
          )}

          {/* ═══ TEACHER / ADMIN: Email + Password ═══ */}
          {(role === 'TEACHER' || role === 'ADMIN') && (
            <form onSubmit={handleTeacherLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: 500 }}>E-mail</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
                  style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', outline: 'none', fontSize: '14px' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: 500 }}>Parol</label>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
                  style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', outline: 'none', fontSize: '14px' }}
                />
              </div>

              <button type="submit" disabled={teacherLoading}
                style={{
                  width: '100%', padding: '14px', borderRadius: '10px', border: 'none', background: 'var(--primary)',
                  color: '#fff', fontWeight: 600, fontSize: '15px', cursor: teacherLoading ? 'not-allowed' : 'pointer',
                  opacity: teacherLoading ? 0.7 : 1, transition: 'opacity 0.2s',
                }}>
                {teacherLoading ? 'Kirilmoqda...' : 'Kirish'}
              </button>
            </form>
          )}
        </div>

        {/* Register link for students */}
        {role === 'STUDENT' && (
          <div style={{ marginTop: '24px', textAlign: 'center' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Yangi talabamisiz?{' '}</span>
            <Link href="/register" style={{ color: '#6366f1', fontWeight: 500, fontSize: '14px', textDecoration: 'none' }}>Ro&apos;yxatdan o&apos;tish</Link>
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
