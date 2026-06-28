'use client';

import { useEffect, useState } from 'react';
import { useAppStore } from '@/store/app-store';
import { useAuthStore } from '@/store/auth-store';
import { t } from '@/lib/i18n';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

interface AiQuiz {
  id: string;
  title: string;
  date: string;
  status: string;
  generatedAt: string;
  subject: { name: string; color: string };
  group: { name: string };
  _count: { questions: number; submissions: number };
  completed?: boolean;
  myScore?: number | null;
  myTotalPoints?: number | null;
}

export default function AiQuizListPage() {
  const { locale } = useAppStore();
  const { user } = useAuthStore();
  const router = useRouter();
  const [quizzes, setQuizzes] = useState<AiQuiz[]>([]);
  const [loading, setLoading] = useState(true);

  // Teacher generate state
  const [showGenerate, setShowGenerate] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');
  const [groupId, setGroupId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [subjects, setSubjects] = useState<Array<{ id: string; name: string }>>([]);
  const [groups, setGroups] = useState<Array<{ id: string; name: string }>>([]);

  const isTeacher = user?.role === 'TEACHER' || user?.role === 'ADMIN';

  useEffect(() => {
    fetchQuizzes();
    if (isTeacher) {
      fetch('/api/subjects').then(r => r.json()).then(d => d.success && setSubjects(d.data));
      fetch('/api/groups').then(r => r.json()).then(d => d.success && setGroups(d.data));
    }
  }, []);

  const fetchQuizzes = async () => {
    try {
      const res = await fetch('/api/ai-quiz');
      const json = await res.json();
      if (json.success) setQuizzes(json.data || []);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const handleGenerate = async () => {
    if (!groupId || !subjectId) {
      setGenerateError('Guruh va fan tanlash shart');
      return;
    }
    setGenerating(true);
    setGenerateError('');
    try {
      const res = await fetch('/api/ai-quiz/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groupId, subjectId }),
      });
      const json = await res.json();
      if (json.success) {
        setShowGenerate(false);
        setGroupId('');
        setSubjectId('');
        fetchQuizzes();
      } else {
        setGenerateError(json.error || 'Xatolik yuz berdi');
      }
    } catch {
      setGenerateError('Tizim xatosi');
    } finally {
      setGenerating(false);
    }
  };

  const isToday = (dateStr: string) => {
    const d = new Date(dateStr);
    const now = new Date();
    return d.toDateString() === now.toDateString();
  };

  if (loading) {
    return (
      <div>
        {[1, 2, 3].map(i => (
          <div key={i} className="skeleton" style={{ height: '140px', borderRadius: 'var(--radius)', marginBottom: '12px' }} />
        ))}
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <button className="btn btn-ghost btn-sm" onClick={() => router.push('/dashboard/exercises')} style={{ marginBottom: '8px' }}>
            ← Mashqlarga qaytish
          </button>
          <h1 style={{ fontSize: '24px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              width: '40px', height: '40px', borderRadius: '12px',
              background: 'linear-gradient(135deg, #8b5cf6, #6366f1)',
              fontSize: '20px',
            }}>
              🤖
            </span>
            AI Kunlik Mashqlar
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
            Sun&apos;iy intellekt tomonidan yaratilgan kunlik test savollari
          </p>
        </div>
        {isTeacher && (
          <button
            className="btn btn-primary"
            onClick={() => setShowGenerate(true)}
            style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              background: 'linear-gradient(135deg, #8b5cf6, #6366f1)',
            }}
          >
            <span style={{ fontSize: '18px' }}>✨</span>
            AI Savol Yaratish
          </button>
        )}
      </div>

      {/* Generate Modal */}
      {showGenerate && (
        <div className="modal-overlay" onClick={() => { setShowGenerate(false); setGenerateError(''); }}>
          <div className="modal-content" style={{ padding: '32px', maxWidth: '500px' }} onClick={e => e.stopPropagation()}>
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <div style={{
                width: '64px', height: '64px', borderRadius: '16px',
                background: 'linear-gradient(135deg, #8b5cf6, #6366f1)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '32px', margin: '0 auto 16px',
              }}>
                🤖
              </div>
              <h2 style={{ fontWeight: 700, fontSize: '20px' }}>AI Savol Yaratish</h2>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '6px' }}>
                Kutubxonadagi materiallardan avtomatik test savollari yaratiladi
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  Fan tanlang *
                </label>
                <select className="input" value={subjectId} onChange={e => setSubjectId(e.target.value)}>
                  <option value="">Tanlang...</option>
                  {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  Guruh tanlang *
                </label>
                <select className="input" value={groupId} onChange={e => setGroupId(e.target.value)}>
                  <option value="">Tanlang...</option>
                  {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </div>
            </div>

            {/* Info box */}
            <div style={{
              marginTop: '16px', padding: '12px 16px',
              background: 'rgba(99,102,241,0.08)',
              border: '1px solid rgba(99,102,241,0.2)',
              borderRadius: '10px',
              fontSize: '12px', color: 'var(--text-secondary)',
              lineHeight: 1.6,
            }}>
              💡 AI kutubxonadagi barcha materiallarni o&apos;qib, talabalar eng ko&apos;p xato qiladigan mavzularga qarab 10 ta savol yaratadi.
            </div>

            {generateError && (
              <div style={{
                marginTop: '12px', padding: '10px 14px',
                background: 'rgba(239,68,68,0.12)',
                border: '1px solid rgba(239,68,68,0.25)',
                borderRadius: '8px', color: '#ef4444', fontSize: '13px',
              }}>
                ⚠️ {generateError}
              </div>
            )}

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button className="btn btn-secondary" onClick={() => { setShowGenerate(false); setGenerateError(''); }}>
                Bekor qilish
              </button>
              <button
                className="btn btn-primary"
                onClick={handleGenerate}
                disabled={generating}
                style={{
                  background: generating ? 'var(--text-muted)' : 'linear-gradient(135deg, #8b5cf6, #6366f1)',
                  display: 'flex', alignItems: 'center', gap: '8px',
                }}
              >
                {generating ? (
                  <>
                    <span className="spinner" style={{
                      width: '16px', height: '16px', border: '2px solid rgba(255,255,255,0.3)',
                      borderTopColor: 'white', borderRadius: '50%',
                      animation: 'spin 0.8s linear infinite',
                    }} />
                    AI ishlamoqda...
                  </>
                ) : (
                  <>✨ Yaratish</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quiz List */}
      {quizzes.length === 0 ? (
        <div className="card" style={{ padding: '60px', textAlign: 'center' }}>
          <div style={{
            width: '80px', height: '80px', borderRadius: '20px',
            background: 'linear-gradient(135deg, rgba(139,92,246,0.15), rgba(99,102,241,0.15))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '36px', margin: '0 auto 20px',
          }}>
            🤖
          </div>
          <h3 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '8px' }}>Hali AI mashqlar yo&apos;q</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '14px', maxWidth: '400px', margin: '0 auto' }}>
            {isTeacher
              ? "Yuqoridagi \"AI Savol Yaratish\" tugmasini bosib, kutubxonadagi materiallardan avtomatik savollar yarating."
              : "O'qituvchi AI mashqlarni yaratganda bu yerda ko'rinadi."
            }
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {quizzes.map(quiz => {
            const today = isToday(quiz.date);
            const completed = quiz.completed;
            const percentage = quiz.myScore != null && quiz.myTotalPoints
              ? Math.round((quiz.myScore / quiz.myTotalPoints) * 100) : null;

            return (
              <div key={quiz.id} className="card" style={{
                padding: '20px',
                borderLeft: today ? '3px solid #8b5cf6' : 'none',
                position: 'relative',
                overflow: 'hidden',
              }}>
                {/* AI gradient accent */}
                <div style={{
                  position: 'absolute', top: 0, right: 0, width: '200px', height: '100%',
                  background: 'linear-gradient(90deg, transparent, rgba(139,92,246,0.03))',
                  pointerEvents: 'none',
                }} />

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', position: 'relative' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                      <span style={{
                        width: '36px', height: '36px', borderRadius: '10px',
                        background: 'linear-gradient(135deg, #8b5cf6, #6366f1)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '18px', flexShrink: 0,
                      }}>
                        🤖
                      </span>
                      <div>
                        <h3 style={{ fontWeight: 700, fontSize: '15px' }}>{quiz.title}</h3>
                        <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          {new Date(quiz.date).toLocaleDateString('uz-UZ', {
                            year: 'numeric', month: 'long', day: 'numeric',
                          })}
                        </p>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <span className="badge badge-primary" style={{ fontSize: '11px' }}>{quiz.subject.name}</span>
                      <span className="badge" style={{
                        fontSize: '11px', background: 'rgba(139,92,246,0.1)',
                        color: '#8b5cf6', border: '1px solid rgba(139,92,246,0.2)',
                      }}>
                        🤖 AI yaratgan
                      </span>
                      <span className="badge" style={{ fontSize: '11px', background: 'var(--bg)', color: 'var(--text-muted)' }}>
                        📝 {quiz._count.questions} savol
                      </span>
                      {today && (
                        <span className="badge" style={{
                          fontSize: '11px', background: 'rgba(16,185,129,0.1)',
                          color: '#10b981', border: '1px solid rgba(16,185,129,0.2)',
                        }}>
                          ⚡ Bugungi
                        </span>
                      )}
                      {completed && (
                        <span className="badge" style={{
                          fontSize: '11px',
                          background: percentage != null && percentage >= 70 ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)',
                          color: percentage != null && percentage >= 70 ? '#10b981' : '#f59e0b',
                        }}>
                          ✅ {percentage}%
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    {user?.role === 'STUDENT' && (
                      completed ? (
                        <Link
                          href={`/dashboard/exercises/ai-quiz/${quiz.id}`}
                          className="btn btn-sm btn-secondary"
                          style={{ textDecoration: 'none' }}
                        >
                          📊 Natijalar
                        </Link>
                      ) : (
                        <Link
                          href={`/dashboard/exercises/ai-quiz/${quiz.id}`}
                          className="btn btn-sm btn-primary"
                          style={{
                            textDecoration: 'none',
                            background: 'linear-gradient(135deg, #8b5cf6, #6366f1)',
                          }}
                        >
                          Boshlash 🚀
                        </Link>
                      )
                    )}
                    {isTeacher && (
                      <Link
                        href={`/dashboard/exercises/ai-quiz/${quiz.id}`}
                        className="btn btn-sm btn-secondary"
                        style={{ textDecoration: 'none' }}
                      >
                        Ko&apos;rish 👁️
                      </Link>
                    )}
                  </div>
                </div>

                {/* Score bar for completed quizzes */}
                {completed && percentage != null && (
                  <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Natija</span>
                      <span style={{ fontSize: '13px', fontWeight: 700, color: percentage >= 70 ? '#10b981' : '#f59e0b' }}>
                        {quiz.myScore}/{quiz.myTotalPoints} ball ({percentage}%)
                      </span>
                    </div>
                    <div style={{ height: '6px', background: 'var(--bg)', borderRadius: '99px', overflow: 'hidden' }}>
                      <div style={{
                        height: '100%', width: `${percentage}%`,
                        background: percentage >= 70
                          ? 'linear-gradient(90deg, #10b981, #34d399)'
                          : 'linear-gradient(90deg, #f59e0b, #fbbf24)',
                        borderRadius: '99px',
                        transition: 'width 0.5s ease',
                      }} />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Spinner animation */}
      <style jsx>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
