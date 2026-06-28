'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';
import { useAppStore } from '@/store/app-store';

interface Question {
  id: string;
  type: string;
  content: string;
  options: string[];
  points: number;
  order: number;
}

interface ResultAnswer {
  questionId: string;
  yourAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  points: number;
  questionContent: string;
  options: string[];
  bookReference: string;
  materialTitle: string;
}

interface SubmissionResult {
  score: number;
  totalPoints: number;
  percentage: number;
  results: ResultAnswer[];
}

export default function AiQuizTakePage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuthStore();
  const { locale } = useAppStore();
  const quizId = params.id as string;

  const [quiz, setQuiz] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentQ, setCurrentQ] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmissionResult | null>(null);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);
  const [previousResult, setPreviousResult] = useState<any>(null);

  useEffect(() => { fetchQuiz(); }, [quizId]);

  const fetchQuiz = async () => {
    try {
      const res = await fetch(`/api/ai-quiz/${quizId}`);
      const json = await res.json();
      if (json.success) {
        setQuiz(json.data);
        if (json.data.alreadySubmitted) {
          setAlreadySubmitted(true);
          setPreviousResult(json.data.submission);
        }
      } else {
        router.push('/dashboard/exercises/ai-quiz');
      }
    } catch { router.push('/dashboard/exercises/ai-quiz'); }
    finally { setLoading(false); }
  };

  const handleSubmit = async () => {
    if (submitting || !quiz) return;
    const unanswered = quiz.questions.length - Object.keys(answers).filter(k => answers[k]).length;
    if (unanswered > 0 && !confirm(`${unanswered} ta savolga javob bermadingiz. Topshirishni xohlaysizmi?`)) return;

    setSubmitting(true);
    try {
      const payload = {
        quizId,
        answers: quiz.questions.map((q: Question) => ({
          questionId: q.id,
          answer: answers[q.id] || '',
        })),
      };
      const res = await fetch('/api/ai-quiz/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success) {
        setResult(json.data);
      } else {
        alert(json.error || 'Xatolik yuz berdi');
      }
    } catch (err) { console.error(err); }
    finally { setSubmitting(false); }
  };

  if (loading) {
    return (
      <div style={{ padding: '40px', maxWidth: '800px', margin: '0 auto' }}>
        <div className="skeleton" style={{ height: '80px', borderRadius: 'var(--radius)', marginBottom: '20px' }} />
        <div className="skeleton" style={{ height: '300px', borderRadius: 'var(--radius)' }} />
      </div>
    );
  }

  if (!quiz) return null;

  // ===== RESULTS SCREEN (after submission or already submitted) =====
  const showResults = result || (alreadySubmitted && previousResult);
  if (showResults) {
    const r = result;
    const prevAnswers = previousResult?.answers;
    const score = r?.score ?? previousResult?.score ?? 0;
    const totalPoints = r?.totalPoints ?? previousResult?.totalPoints ?? 0;
    const percentage = r?.percentage ?? (totalPoints > 0 ? Math.round((score / totalPoints) * 100) : 0);
    const resultItems: ResultAnswer[] = r?.results ?? prevAnswers?.map((a: any) => ({
      questionId: a.questionId,
      yourAnswer: a.answer,
      correctAnswer: a.question?.correctAnswer,
      isCorrect: a.isCorrect,
      points: a.points,
      questionContent: a.question?.content,
      options: a.question?.options || [],
      bookReference: a.question?.bookReference || '',
      materialTitle: a.question?.material?.title || '',
    })) ?? [];

    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '20px' }}>
        <div style={{ maxWidth: '800px', margin: '0 auto' }}>
          {/* Score Header */}
          <div className="card animate-fade-in" style={{ padding: '32px', textAlign: 'center', marginBottom: '20px' }}>
            <div style={{ fontSize: '56px', marginBottom: '12px' }}>
              {percentage >= 80 ? '🏆' : percentage >= 60 ? '👍' : '📚'}
            </div>
            <h1 style={{ fontSize: '22px', fontWeight: 700, marginBottom: '4px' }}>
              {percentage >= 80 ? 'Ajoyib natija!' : percentage >= 60 ? 'Yaxshi natija!' : 'Qayta takrorlang!'}
            </h1>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '24px' }}>{quiz.title}</p>

            <div style={{ display: 'flex', justifyContent: 'center', gap: '20px', marginBottom: '24px' }}>
              <div style={{ padding: '16px 24px', borderRadius: '12px', background: 'var(--bg)' }}>
                <div style={{ fontSize: '28px', fontWeight: 800, color: percentage >= 70 ? '#10b981' : '#f59e0b' }}>{score}</div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Ball</div>
              </div>
              <div style={{ padding: '16px 24px', borderRadius: '12px', background: 'var(--bg)' }}>
                <div style={{ fontSize: '28px', fontWeight: 800 }}>{totalPoints}</div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Jami</div>
              </div>
              <div style={{ padding: '16px 24px', borderRadius: '12px', background: 'var(--bg)' }}>
                <div style={{ fontSize: '28px', fontWeight: 800, color: percentage >= 70 ? '#10b981' : '#f59e0b' }}>{percentage}%</div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Foiz</div>
              </div>
            </div>

            {/* Progress bar */}
            <div style={{ height: '8px', background: 'var(--bg)', borderRadius: '99px', overflow: 'hidden', maxWidth: '400px', margin: '0 auto' }}>
              <div style={{
                height: '100%', width: `${percentage}%`,
                background: percentage >= 70 ? 'linear-gradient(90deg, #10b981, #34d399)' : 'linear-gradient(90deg, #f59e0b, #fbbf24)',
                borderRadius: '99px', transition: 'width 1s ease',
              }} />
            </div>
          </div>

          {/* Question Results with Book References */}
          <h2 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            📖 Batafsil natijalar va kitob havolalari
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {resultItems.map((item, i) => (
              <div key={i} className="card" style={{
                padding: '20px',
                borderLeft: `3px solid ${item.isCorrect ? '#10b981' : '#ef4444'}`,
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', marginBottom: '12px' }}>
                  <span style={{
                    width: '28px', height: '28px', borderRadius: '8px', flexShrink: 0,
                    background: item.isCorrect ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
                    color: item.isCorrect ? '#10b981' : '#ef4444',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '14px', fontWeight: 700,
                  }}>
                    {item.isCorrect ? '✓' : '✗'}
                  </span>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontSize: '14px', fontWeight: 500, lineHeight: 1.5, marginBottom: '8px' }}>
                      {i + 1}. {item.questionContent}
                    </p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
                      <div>
                        <span style={{ color: 'var(--text-muted)' }}>Sizning javob: </span>
                        <span style={{ fontWeight: 600, color: item.isCorrect ? '#10b981' : '#ef4444' }}>
                          {item.yourAnswer || '(Javob berilmagan)'}
                        </span>
                      </div>
                      {!item.isCorrect && (
                        <div>
                          <span style={{ color: 'var(--text-muted)' }}>To&apos;g&apos;ri javob: </span>
                          <span style={{ fontWeight: 600, color: '#10b981' }}>{item.correctAnswer}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="badge" style={{
                    fontSize: '11px', flexShrink: 0,
                    background: item.isCorrect ? 'rgba(16,185,129,0.1)' : 'var(--bg)',
                    color: item.isCorrect ? '#10b981' : 'var(--text-muted)',
                  }}>
                    {item.points}/{10} ball
                  </span>
                </div>

                {/* Book Reference - THE KEY FEATURE */}
                <div style={{
                  padding: '12px 16px',
                  background: item.isCorrect ? 'rgba(99,102,241,0.05)' : 'rgba(245,158,11,0.08)',
                  border: `1px solid ${item.isCorrect ? 'rgba(99,102,241,0.15)' : 'rgba(245,158,11,0.2)'}`,
                  borderRadius: '10px',
                  fontSize: '12px', lineHeight: 1.6,
                }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                    <span style={{ fontSize: '16px', flexShrink: 0 }}>📖</span>
                    <div>
                      <div style={{ fontWeight: 600, color: 'var(--text)', marginBottom: '2px' }}>
                        {item.bookReference}
                      </div>
                      {item.materialTitle && (
                        <div style={{ color: 'var(--text-muted)' }}>
                          Material: &quot;{item.materialTitle}&quot;
                        </div>
                      )}
                      {!item.isCorrect && (
                        <div style={{ marginTop: '6px', color: '#f59e0b', fontWeight: 500 }}>
                          💡 Bu mavzuni qayta o&apos;qing — yuqoridagi manba sahifalarini ko&apos;rib chiqing
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '24px', marginBottom: '40px' }}
            onClick={() => router.push('/dashboard/exercises/ai-quiz')}
          >
            ← AI Mashqlarga qaytish
          </button>
        </div>
      </div>
    );
  }

  // ===== QUIZ TAKING UI =====
  const questions: Question[] = quiz.questions?.sort((a: Question, b: Question) => a.order - b.order) || [];
  const currentQuestion = questions[currentQ];
  const answeredCount = Object.keys(answers).filter(k => answers[k]).length;
  const progress = questions.length > 0 ? (answeredCount / questions.length) * 100 : 0;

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
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{
            width: '32px', height: '32px', borderRadius: '8px',
            background: 'linear-gradient(135deg, #8b5cf6, #6366f1)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '16px',
          }}>🤖</span>
          <div>
            <h1 style={{ fontWeight: 700, fontSize: '15px' }}>{quiz.title}</h1>
            <p style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              {quiz.subject?.name} · {answeredCount}/{questions.length} javoblangan
            </p>
          </div>
        </div>
        <button className="btn btn-primary btn-sm" onClick={handleSubmit} disabled={submitting}
          style={{ background: 'linear-gradient(135deg, #8b5cf6, #6366f1)' }}>
          {submitting ? '⏳' : '✅'} Topshirish
        </button>
      </header>

      {/* Progress bar */}
      <div style={{ height: '3px', background: 'var(--border)' }}>
        <div style={{
          height: '100%', width: `${progress}%`,
          background: 'linear-gradient(90deg, #8b5cf6, #6366f1)',
          transition: 'width 0.3s ease',
        }} />
      </div>

      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '24px', display: 'grid', gridTemplateColumns: '1fr 220px', gap: '20px' }}>
        {/* Question Card */}
        {currentQuestion && (
          <div>
            <div className="card animate-fade-in" style={{ padding: '32px' }} key={currentQuestion.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <span className="badge" style={{ background: 'rgba(139,92,246,0.1)', color: '#8b5cf6', border: '1px solid rgba(139,92,246,0.2)' }}>
                  Savol {currentQ + 1} / {questions.length}
                </span>
                <span className="badge" style={{ background: 'var(--bg)', color: 'var(--text-muted)' }}>
                  {currentQuestion.points} ball
                </span>
              </div>

              <p style={{ fontSize: '17px', fontWeight: 500, lineHeight: 1.6, marginBottom: '28px' }}>
                {currentQuestion.content}
              </p>

              {/* Answer Options */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {(currentQuestion.options || []).map((opt: string, i: number) => {
                  const isSelected = answers[currentQuestion.id] === opt;
                  return (
                    <button
                      key={i}
                      onClick={() => setAnswers(prev => ({ ...prev, [currentQuestion.id]: opt }))}
                      style={{
                        padding: '14px 18px', borderRadius: 'var(--radius-sm)', textAlign: 'left',
                        border: `1.5px solid ${isSelected ? '#8b5cf6' : 'var(--border)'}`,
                        background: isSelected ? 'rgba(139,92,246,0.06)' : 'var(--bg)',
                        color: isSelected ? 'var(--text)' : 'var(--text-muted)',
                        fontWeight: isSelected ? 600 : 400, fontSize: '15px', cursor: 'pointer',
                        transition: 'all 0.15s',
                      }}
                    >
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        width: '24px', height: '24px', borderRadius: '50%', marginRight: '12px', fontSize: '12px',
                        background: isSelected ? '#8b5cf6' : 'var(--border)',
                        color: isSelected ? 'white' : 'var(--text-muted)',
                      }}>
                        {String.fromCharCode(65 + i)}
                      </span>
                      {opt}
                    </button>
                  );
                })}
              </div>

              {/* Navigation */}
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '28px' }}>
                <button className="btn btn-secondary" disabled={currentQ === 0} onClick={() => setCurrentQ(q => q - 1)}>
                  ← Oldingi
                </button>
                <button className="btn btn-primary" disabled={currentQ === questions.length - 1} onClick={() => setCurrentQ(q => q + 1)}
                  style={{ background: 'linear-gradient(135deg, #8b5cf6, #6366f1)' }}>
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
                      border: isCurrent ? '1.5px solid #8b5cf6' : '1px solid var(--border)',
                      background: isCurrent ? '#8b5cf6' : isAnswered ? 'rgba(139,92,246,0.1)' : 'var(--bg)',
                      color: isCurrent ? 'white' : isAnswered ? '#8b5cf6' : 'var(--text-muted)',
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
                { color: '#8b5cf6', bg: 'rgba(139,92,246,0.1)', label: `Javoblangan (${answeredCount})` },
                { color: 'var(--text-muted)', bg: 'var(--bg)', label: `Javoblanmagan (${questions.length - answeredCount})` },
              ].map((s, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: 'var(--text-muted)' }}>
                  <div style={{ width: '14px', height: '14px', borderRadius: '4px', background: s.bg, border: `1px solid ${s.color}`, flexShrink: 0 }} />
                  {s.label}
                </div>
              ))}
            </div>

            <button
              className="btn"
              style={{ width: '100%', marginTop: '16px', background: 'linear-gradient(135deg, #8b5cf6, #6366f1)', color: 'white', border: 'none' }}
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
