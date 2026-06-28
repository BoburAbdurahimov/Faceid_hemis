'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';
import { useAppStore } from '@/store/app-store';
import { t } from '@/lib/i18n';

interface Question {
  id: string;
  type: 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'SHORT_ANSWER';
  content: string;
  options?: string[];
  points: number;
  order: number;
}

interface Exercise {
  id: string;
  title: string;
  content: string;
  fileUrl: string;
  type: 'TEXT' | 'TEST' | 'WRITING';
  totalPoints: number;
  dueDate: string;
  subject: { name: string; color: string };
  group: { name: string };
  questions: Question[];
}

export default function ExerciseTakePage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuthStore();
  const { locale } = useAppStore();
  const exerciseId = params.id as string;

  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [loading, setLoading] = useState(true);
  
  // For Test/Writing types
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentQ, setCurrentQ] = useState(0);

  // For Text types
  const [textContent, setTextContent] = useState('');
  
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<{ score: number | null; type: string } | null>(null);

  useEffect(() => {
    fetchExercise();
  }, [exerciseId]);

  const fetchExercise = async () => {
    try {
      const res = await fetch(`/api/exercises/${exerciseId}`);
      const json = await res.json();
      if (json.success) {
        setExercise(json.data);
      } else {
        router.push('/dashboard/exercises');
      }
    } catch {
      router.push('/dashboard/exercises');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (submitting || submitted || !exercise) return;
    setSubmitting(true);

    try {
      let payload: any = { exerciseId };

      if (exercise.type === 'TEXT') {
        payload.content = textContent;
      } else {
        payload.answers = exercise.questions.map((q) => ({
          questionId: q.id,
          answer: answers[q.id] || '',
        }));
      }

      const res = await fetch('/api/exercises/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (json.success) {
        setSubmitted(true);
        setResult(json.data);
      } else {
        alert(json.error || "Xatolik yuz berdi");
      }
    } catch (err) {
      console.error('Submit error:', err);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '40px', maxWidth: '800px', margin: '0 auto' }}>
        <div className="skeleton" style={{ height: '80px', borderRadius: 'var(--radius)', marginBottom: '20px' }} />
        <div className="skeleton" style={{ height: '300px', borderRadius: 'var(--radius)' }} />
      </div>
    );
  }

  if (!exercise) return null;

  // Results screen
  if (submitted && result) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', padding: '20px' }}>
        <div className="card animate-fade-in" style={{ padding: '48px', textAlign: 'center', maxWidth: '500px', width: '100%' }}>
          <div style={{ fontSize: '64px', marginBottom: '16px' }}>🎉</div>
          <h1 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '8px' }}>
            Javobingiz qabul qilindi!
          </h1>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '32px', fontSize: '14px' }}>
            {exercise.title}
          </p>

          {result.type === 'TEST' && result.score !== null && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '28px' }}>
              <div style={{ padding: '16px', borderRadius: 'var(--radius-sm)', background: 'var(--bg)' }}>
                <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--success)' }}>{result.score}</div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Ball</div>
              </div>
              <div style={{ padding: '16px', borderRadius: 'var(--radius-sm)', background: 'var(--bg)' }}>
                <div style={{ fontSize: '22px', fontWeight: 800 }}>{exercise.totalPoints}</div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Jami ball</div>
              </div>
            </div>
          )}

          <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => router.push('/dashboard/exercises')}>
            ← Mashqlarga qaytish
          </button>
        </div>
      </div>
    );
  }

  // Text Exercise UI
  if (exercise.type === 'TEXT') {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '40px 20px' }}>
        <div style={{ maxWidth: '800px', margin: '0 auto' }}>
          <button className="btn btn-ghost btn-sm" onClick={() => router.push('/dashboard/exercises')} style={{ marginBottom: '16px' }}>
            ← Orqaga
          </button>
          
          <div className="card" style={{ padding: '32px' }}>
            <h1 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '8px' }}>{exercise.title}</h1>
            <div style={{ display: 'flex', gap: '10px', marginBottom: '24px' }}>
              <span className="badge badge-primary">{exercise.subject.name}</span>
              <span className="badge" style={{ background: 'var(--bg)', color: 'var(--text-muted)' }}>📄 Oddiy Mashq</span>
            </div>
            
            <div style={{ padding: '20px', background: 'var(--bg)', borderRadius: 'var(--radius)', marginBottom: '32px' }}>
              <p style={{ fontSize: '15px', lineHeight: 1.6 }}>{exercise.content}</p>
              {exercise.fileUrl && (
                <a href={exercise.fileUrl} download className="btn btn-secondary btn-sm" style={{ marginTop: '16px', display: 'inline-flex' }}>
                  📥 Biriktirilgan faylni yuklab olish
                </a>
              )}
            </div>

            <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '12px' }}>Javobingiz:</h3>
            <textarea
              className="input"
              rows={8}
              placeholder="Javob matnini bu yerga yozing..."
              value={textContent}
              onChange={(e) => setTextContent(e.target.value)}
              style={{ resize: 'vertical', fontSize: '15px', lineHeight: 1.6, marginBottom: '20px' }}
            />

            <button
              className="btn btn-primary"
              style={{ width: '100%', fontSize: '15px' }}
              onClick={handleSubmit}
              disabled={submitting || !textContent.trim()}
            >
              {submitting ? '⏳ Yuborilmoqda...' : '✅ Javobni yuborish'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Test / Writing UI
  const questions = exercise.questions.sort((a, b) => a.order - b.order);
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
          <h1 style={{ fontWeight: 700, fontSize: '16px' }}>{exercise.title}</h1>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {exercise.subject.name} · {answeredCount}/{questions.length} javoblangan
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            className="btn btn-primary btn-sm"
            onClick={handleSubmit}
            disabled={submitting}
          >
            {submitting ? '⏳' : '✅'} Topshirish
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

      <div className="grid-responsive" style={{ maxWidth: '900px', margin: '0 auto', padding: '24px', display: 'grid', gridTemplateColumns: '1fr 220px', gap: '20px' }}>
        {/* Question Card */}
        {currentQuestion && (
          <div>
            <div className="card animate-fade-in" style={{ padding: '32px' }} key={currentQuestion.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <span className="badge badge-primary">
                  Savol {currentQ + 1} / {questions.length}
                </span>
                <span className="badge" style={{ background: 'var(--bg)', color: 'var(--text-muted)' }}>
                  {currentQuestion.points} ball
                </span>
              </div>

              <p style={{ fontSize: '18px', fontWeight: 500, lineHeight: 1.6, marginBottom: '28px' }}>
                {currentQuestion.content}
              </p>

              {/* Answer Options */}
              {currentQuestion.type === 'MULTIPLE_CHOICE' || currentQuestion.type === 'TRUE_FALSE' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {(currentQuestion.options || (currentQuestion.type === 'TRUE_FALSE' ? ['Ha', "Yo'q"] : [])).map((opt: string, i: number) => {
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
                  value={answers[currentQuestion.id] || ''}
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
        )}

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
              onClick={handleSubmit}
              disabled={submitting}
            >
              {submitting ? '⏳ Topshirilmoqda...' : '✅ Topshirish'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
