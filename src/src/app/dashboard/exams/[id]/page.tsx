'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';
import { useAppStore } from '@/store/app-store';
import { t } from '@/lib/i18n';
import { FaceProctor, type Violation } from '@/lib/face-proctor';
import { BrowserLockdown } from '@/lib/browser-lockdown';
import FaceEnrollment from '@/components/proctoring/FaceEnrollment';
import CameraPreview from '@/components/proctoring/CameraPreview';
import ReVerifyModal from '@/components/proctoring/ReVerifyModal';
import ViolationToast from '@/components/proctoring/ViolationToast';

interface Question {
  id: string;
  type: 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'SHORT_ANSWER';
  content: string;
  options?: string[];
  points: number;
  order: number;
}

interface Exam {
  id: string;
  title: string;
  description: string;
  type: 'TEST' | 'WRITING';
  duration: number;
  totalPoints: number;
  startTime: string;
  endTime: string;
  subject: { name: string; color: string };
  group: { name: string };
  questions: Question[];
}

export default function ExamTakePage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuthStore();
  const { locale } = useAppStore();
  const examId = params.id as string;

  // ---- Existing exam state (untouched) ----
  const [exam, setExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentQ, setCurrentQ] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<{ score: number; totalPoints: number; passed: boolean } | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // ---- Proctoring state (new) ----
  const [proctorReady, setProctorReady] = useState(false);
  const [showReVerify, setShowReVerify] = useState(false);
  const [examPaused, setExamPaused] = useState(false);
  const [currentViolation, setCurrentViolation] = useState<Violation | null>(null);
  const [hasRecentViolation, setHasRecentViolation] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);

  const proctorRef = useRef<FaceProctor | null>(null);
  const lockdownRef = useRef<BrowserLockdown | null>(null);
  const reVerifyTimerRef = useRef<NodeJS.Timeout | null>(null);
  const violationCountRef = useRef(0);
  const autoSubmittedRef = useRef(false);

  // ---- Fetch exam (unchanged) ----
  useEffect(() => {
    fetchExam();
  }, [examId]);

  // ---- Timer (unchanged — only starts after proctoring ready) ----
  useEffect(() => {
    if (!exam || !proctorReady) return;
    setTimeLeft(exam.duration * 60);
    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current!);
  }, [exam, proctorReady]);

  // ---- Initialize proctoring after enrollment ----
  useEffect(() => {
    if (!proctorReady || !exam) return;

    const proctor = proctorRef.current;
    if (!proctor) return;

    // Start silent monitoring
    proctor.startMonitoring();

    // Activate browser lockdown
    lockdownRef.current = new BrowserLockdown((type) => {
      proctor.logViolation(type as Violation['type'], 'WARNING');
    });
    lockdownRef.current.activate();

    // Hard re-verify every 10 minutes
    reVerifyTimerRef.current = setInterval(() => {
      if (!autoSubmittedRef.current) {
        setShowReVerify(true);
      }
    }, 10 * 60 * 1000);

    // Heartbeat every 30 seconds
    const heartbeatTimer = setInterval(async () => {
      if (autoSubmittedRef.current) return;
      const currentProctor = proctorRef.current;
      if (!currentProctor) return;
      
      const summary = currentProctor.getViolationSummary();
      if (summary.violations.length > 0) {
        try {
          await fetch('/api/exams/heartbeat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              examId,
              violations: summary.violations
            })
          });
        } catch (e) {}
      }
    }, 30000);

    return () => {
      proctor.stopMonitoring();
      lockdownRef.current?.deactivate();
      if (reVerifyTimerRef.current) clearInterval(reVerifyTimerRef.current);
      clearInterval(heartbeatTimer);
    };
  }, [proctorReady, exam]);

  // ---- Cleanup on unmount ----
  useEffect(() => {
    return () => {
      proctorRef.current?.destroy();
    };
  }, []);

  const fetchExam = async () => {
    try {
      const res = await fetch(`/api/exams/${examId}`);
      const json = await res.json();
      if (json.success) {
        setExam(json.data);
        // Initialize proctor instance
        const proctor = new FaceProctor();
        proctor.onViolation = handleViolation;
        proctorRef.current = proctor;
      } else {
        router.push('/dashboard/exams');
      }
    } catch {
      router.push('/dashboard/exams');
    } finally {
      setLoading(false);
    }
  };

  // ---- Violation escalation handler ----
  const handleViolation = useCallback((violation: Violation) => {
    violationCountRef.current += 1;
    const count = violationCountRef.current;

    setCurrentViolation({ ...violation });
    setHasRecentViolation(true);
    setTimeout(() => setHasRecentViolation(false), 3000);

    if (count === 1) {
      // Violation 1: dismissible warning toast (already shown via setCurrentViolation)
    } else if (count === 2) {
      // Violation 2: pause exam, force re-verification
      setExamPaused(true);
      setShowReVerify(true);
    } else if (count >= 3 && !autoSubmittedRef.current) {
      // Violation 3: auto-submit immediately
      autoSubmittedRef.current = true;
      handleSubmit(true);
    }
  }, []);

  // ---- Submit (modified to include proctoring data) ----
  const handleSubmit = useCallback(async (forceFlagged?: boolean) => {
    if (submitting || submitted || !exam) return;
    setSubmitting(true);
    clearInterval(timerRef.current!);

    const proctor = proctorRef.current;
    const summary = proctor?.getViolationSummary() || { flagged: false, violations: [] };
    const flagged = forceFlagged || summary.flagged;

    try {
      const submissionAnswers = exam.questions.map((q) => ({
        questionId: q.id,
        answer: answers[q.id] || '',
      }));

      const res = await fetch('/api/exams/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examId,
          answers: submissionAnswers,
          flagged,
          violations: summary.violations,
        }),
      });

      const json = await res.json();
      if (json.success) {
        setSubmitted(true);
        setResult(json.data);
      }
    } catch (err) {
      console.error('Submit error:', err);
    } finally {
      setSubmitting(false);
      // Cleanup proctoring
      proctorRef.current?.destroy();
      lockdownRef.current?.deactivate();
      if (reVerifyTimerRef.current) clearInterval(reVerifyTimerRef.current);
    }
  }, [submitting, submitted, exam, answers, examId]);

  // ---- Enrollment complete ----
  const handleEnrollmentComplete = useCallback(() => {
    const proctor = proctorRef.current;
    if (proctor) {
      try {
        const stream = (document.querySelector('.proctor-overlay video') as HTMLVideoElement)?.srcObject as MediaStream;
        if (stream) setCameraStream(stream);
      } catch {}
    }
    setProctorReady(true);
  }, []);

  const handleEnrollmentFail = useCallback(() => {
    router.push('/dashboard/exams');
  }, [router]);

  // ---- Re-verify handlers ----
  const handleReVerifyPass = useCallback(() => {
    setShowReVerify(false);
    setExamPaused(false);
  }, []);

  const handleReVerifyFail = useCallback(() => {
    setShowReVerify(false);
    const proctor = proctorRef.current;
    if (proctor) {
      proctor.logViolation('REVERIFY_FAIL', 'CRITICAL');
    }
  }, []);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const isUrgent = timeLeft < 120 && timeLeft > 0;

  // ---- Loading state ----
  if (loading) {
    return (
      <div style={{ padding: '40px', maxWidth: '800px', margin: '0 auto' }}>
        <div className="skeleton" style={{ height: '80px', borderRadius: 'var(--radius)', marginBottom: '20px' }} />
        <div className="skeleton" style={{ height: '300px', borderRadius: 'var(--radius)' }} />
      </div>
    );
  }

  if (!exam) return null;

  // ---- Face Enrollment Gate (new) ----
  if (!proctorReady && user?.role === 'STUDENT' && proctorRef.current) {
    return (
      <FaceEnrollment
        examId={examId}
        proctor={proctorRef.current}
        onComplete={handleEnrollmentComplete}
        onFail={handleEnrollmentFail}
      />
    );
  }

  // ---- Results screen (unchanged) ----
  if (submitted && result) {
    const pct = Math.round((result.score / result.totalPoints) * 100);
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', padding: '20px' }}>
        <div className="card animate-fade-in" style={{ padding: '48px', textAlign: 'center', maxWidth: '500px', width: '100%' }}>
          <div style={{ fontSize: '64px', marginBottom: '16px' }}>
            {result.passed ? '🏆' : '😔'}
          </div>
          <h1 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '8px' }}>
            {result.passed ? 'Tabriklaymiz!' : 'Afsuski...'}
          </h1>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '32px', fontSize: '14px' }}>
            {exam.title}
          </p>

          <div style={{
            width: '120px', height: '120px', borderRadius: '50%', margin: '0 auto 24px',
            background: `conic-gradient(${result.passed ? 'var(--success)' : 'var(--error)'} ${pct * 3.6}deg, var(--border) 0deg)`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            position: 'relative',
          }}>
            <div style={{
              width: '90px', height: '90px', borderRadius: '50%',
              background: 'var(--bg-card)', display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center',
            }}>
              <span style={{ fontSize: '24px', fontWeight: 800 }}>{pct}%</span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '28px' }}>
            <div style={{ padding: '16px', borderRadius: 'var(--radius-sm)', background: 'var(--bg)' }}>
              <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--success)' }}>{result.score}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Ball</div>
            </div>
            <div style={{ padding: '16px', borderRadius: 'var(--radius-sm)', background: 'var(--bg)' }}>
              <div style={{ fontSize: '22px', fontWeight: 800 }}>{result.totalPoints}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Jami ball</div>
            </div>
          </div>

          {/* Show if flagged */}
          {proctorRef.current && proctorRef.current.violationCount > 0 && (
            <div style={{
              padding: '12px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--amber-bg)',
              color: 'var(--amber)',
              fontSize: '12px',
              fontWeight: 500,
              marginBottom: '16px',
            }}>
              ⚠️ Bu imtihon {proctorRef.current.violationCount} ta qoidabuzarlik bilan topshirildi
            </div>
          )}

          <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => router.push('/dashboard/exams')}>
            ← Imtihonlarga qaytish
          </button>
        </div>
      </div>
    );
  }

  const questions = exam.questions.sort((a, b) => a.order - b.order);
  const currentQuestion = questions[currentQ];
  const answeredCount = Object.keys(answers).filter((k) => answers[k]).length;
  const progress = (answeredCount / questions.length) * 100;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      {/* Header */}
      <header style={{
        position: 'sticky', top: 0, zIndex: 20,
        padding: '12px 24px',
        background: 'var(--bg-card)',
        borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div>
          <h1 style={{ fontWeight: 700, fontSize: '16px' }}>{exam.title}</h1>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {exam.subject.name} · {answeredCount}/{questions.length} javoblangan
            {proctorRef.current && proctorRef.current.violationCount > 0 && (
              <span style={{ color: 'var(--red)', marginLeft: '8px' }}>
                · ⚠️ {proctorRef.current.violationCount} qoidabuzarlik
              </span>
            )}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            padding: '8px 16px', borderRadius: 'var(--radius-sm)', fontWeight: 700, fontSize: '18px',
            background: isUrgent ? 'rgba(239,68,68,0.1)' : 'var(--bg)',
            color: isUrgent ? 'var(--error)' : 'var(--text)',
            border: `1px solid ${isUrgent ? 'rgba(239,68,68,0.3)' : 'var(--border)'}`,
            animation: isUrgent ? 'pulse 1s infinite' : 'none',
          }}>
            ⏱️ {formatTime(timeLeft)}
          </div>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => handleSubmit()}
            disabled={submitting}
          >
            {submitting ? '⏳' : '✅'} {t('exams.submit', locale)}
          </button>
        </div>
      </header>

      {/* Progress bar */}
      <div style={{ height: '3px', background: 'var(--border)' }}>
        <div style={{
          height: '100%', width: `${progress}%`,
          background: 'var(--text)',
          transition: 'width 0.3s ease',
        }} />
      </div>

      <div className="grid-responsive exam-content" style={{ maxWidth: '900px', margin: '0 auto', padding: '24px', display: 'grid', gridTemplateColumns: '1fr 220px', gap: '20px' }}>
        {/* Question Card */}
        <div>
          <div className="card animate-fade-in" style={{ padding: '32px' }} key={currentQuestion?.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <span className="badge badge-primary">
                {t('exams.question', locale)} {currentQ + 1} / {questions.length}
              </span>
              <span className="badge" style={{ background: 'var(--bg)', color: 'var(--text-muted)' }}>
                {currentQuestion?.points} ball
              </span>
            </div>

            <p style={{ fontSize: '18px', fontWeight: 500, lineHeight: 1.6, marginBottom: '28px' }}>
              {currentQuestion?.content}
            </p>

            {/* Answer Options */}
            {currentQuestion?.type === 'MULTIPLE_CHOICE' || currentQuestion?.type === 'TRUE_FALSE' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {(currentQuestion.options || (currentQuestion.type === 'TRUE_FALSE' ? ['Ha', "Yo'q"] : [])).map((opt, i) => {
                  const isSelected = answers[currentQuestion.id] === opt;
                  return (
                    <button
                      key={i}
                      onClick={() => setAnswers((prev) => ({ ...prev, [currentQuestion.id]: opt }))}
                      style={{
                        padding: '14px 18px', borderRadius: 'var(--radius-sm)', textAlign: 'left',
                        border: `1px solid ${isSelected ? 'var(--text)' : 'var(--border)'}`,
                        background: isSelected ? 'var(--bg)' : 'var(--bg)',
                        color: isSelected ? 'var(--text)' : 'var(--text-muted)',
                        fontWeight: isSelected ? 600 : 400, fontSize: '15px', cursor: 'pointer',
                        transition: 'all 0.15s',
                      }}
                    >
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        width: '24px', height: '24px', borderRadius: '50%', marginRight: '12px', fontSize: '12px',
                        background: isSelected ? 'var(--primary)' : 'var(--border)', color: isSelected ? 'white' : 'var(--text-muted)',
                      }}>
                        {String.fromCharCode(65 + i)}
                      </span>
                      {opt}
                    </button>
                  );
                })}
              </div>
            ) : (
              <textarea
                className="input"
                placeholder="Javobingizni yozing..."
                value={answers[currentQuestion?.id] || ''}
                onChange={(e) => setAnswers((prev) => ({ ...prev, [currentQuestion.id]: e.target.value }))}
                rows={8}
                style={{ resize: 'vertical', fontSize: '15px', lineHeight: 1.7 }}
              />
            )}

            {/* Navigation */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '28px' }}>
              <button
                className="btn btn-secondary"
                disabled={currentQ === 0}
                onClick={() => setCurrentQ((q) => q - 1)}
              >
                ← Oldingi
              </button>
              <button
                className="btn btn-primary"
                disabled={currentQ === questions.length - 1}
                onClick={() => setCurrentQ((q) => q + 1)}
              >
                Keyingi →
              </button>
            </div>
          </div>
        </div>

        {/* Question Navigator Sidebar */}
        <div>
          <div className="card" style={{ padding: '16px', position: 'sticky', top: '80px' }}>
            <p style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Savollar
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px' }}>
              {questions.map((q, i) => {
                const isAnswered = !!answers[q.id];
                const isCurrent = i === currentQ;
                return (
                  <button
                    key={q.id}
                    onClick={() => setCurrentQ(i)}
                    style={{
                      width: '36px', height: '36px', borderRadius: '8px', fontSize: '12px', fontWeight: 700,
                      border: isCurrent ? '1px solid var(--text)' : '1px solid var(--border)',
                      background: isCurrent ? 'var(--text)' : isAnswered ? 'var(--bg)' : 'var(--bg)',
                      color: isCurrent ? 'white' : isAnswered ? 'var(--text)' : 'var(--text-muted)',
                      cursor: 'pointer', transition: 'all 0.15s',
                    }}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>

            <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {[
                { color: 'var(--success)', bg: 'rgba(16,185,129,0.1)', label: `Javoblangan (${answeredCount})` },
                { color: 'var(--text-muted)', bg: 'var(--bg)', label: `Javoblanmagan (${questions.length - answeredCount})` },
              ].map((s, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: 'var(--text-muted)' }}>
                  <div style={{ width: '14px', height: '14px', borderRadius: '4px', background: s.bg, border: `1px solid ${s.color}`, flexShrink: 0 }} />
                  {s.label}
                </div>
              ))}
            </div>

            <button
              className="btn btn-danger"
              style={{ width: '100%', marginTop: '16px' }}
              onClick={() => handleSubmit()}
              disabled={submitting}
            >
              {submitting ? '⏳ Topshirilmoqda...' : '✅ Topshirish'}
            </button>

            {/* Proctoring status indicator */}
            {proctorReady && (
              <div style={{
                marginTop: '12px',
                padding: '8px',
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(34, 197, 94, 0.08)',
                border: '1px solid rgba(34, 197, 94, 0.2)',
                fontSize: '11px',
                color: 'var(--green)',
                textAlign: 'center',
              }}>
                🛡️ Proktoring faol
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ---- Proctoring Overlays ---- */}

      {/* Camera Preview Thumbnail */}
      {proctorReady && cameraStream && (
        <CameraPreview stream={cameraStream} hasViolation={hasRecentViolation} />
      )}

      {/* Re-Verify Modal */}
      {showReVerify && proctorRef.current && (
        <ReVerifyModal
          proctor={proctorRef.current}
          onPass={handleReVerifyPass}
          onFail={handleReVerifyFail}
        />
      )}

      {/* Exam Paused Overlay (behind re-verify modal) */}
      {examPaused && !showReVerify && (
        <div className="exam-paused-overlay">
          <div className="card" style={{ padding: '32px', textAlign: 'center', maxWidth: '380px' }}>
            <div style={{ fontSize: '40px', marginBottom: '12px' }}>⏸️</div>
            <h2 style={{ fontWeight: 700, marginBottom: '8px' }}>Imtihon to&apos;xtatildi</h2>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '16px' }}>
              Qoidabuzarlik aniqlandi. Davom etish uchun shaxsingizni tasdiqlang.
            </p>
            <button className="btn btn-primary" onClick={() => setShowReVerify(true)}>
              🛡️ Shaxsni tasdiqlash
            </button>
          </div>
        </div>
      )}

      {/* Violation Toast */}
      <ViolationToast
        violation={currentViolation}
        onDismiss={() => setCurrentViolation(null)}
      />

      <style jsx>{`
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.6; } }
      `}</style>
    </div>
  );
}
