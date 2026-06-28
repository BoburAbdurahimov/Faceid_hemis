'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';
import { useAppStore } from '@/store/app-store';

interface Violation {
  timestamp: string;
  type: string;
  severity: 'WARNING' | 'CRITICAL';
}

interface SubmissionResult {
  id: string;
  studentName: string;
  studentEmail: string;
  score: number | null;
  totalPoints: number | null;
  status: string;
  flagged: boolean;
  violations: Violation[];
  submittedAt: string | null;
  attemptNumber: number;
}

interface ExamInfo {
  id: string;
  title: string;
  totalPoints: number;
  type: string;
}

const violationLabels: Record<string, string> = {
  FACE_MISMATCH: 'Yuz mos kelmadi',
  NO_FACE: 'Yuz aniqlanmadi',
  MULTIPLE_FACES: 'Bir nechta yuz',
  TAB_SWITCH: 'Sahifadan chiqish',
  BLOCKED_KEY: 'Taqiqlangan tugma',
  RIGHT_CLICK: "O'ng tugma",
  REVERIFY_FAIL: "Qayta tekshiruv o'tilmadi",
  REVERIFY_TIMEOUT: 'Tekshiruv vaqti tugadi',
};

export default function ExamResultsPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuthStore();
  const { locale } = useAppStore();
  const examId = params.id as string;

  const [exam, setExam] = useState<ExamInfo | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (user?.role !== 'TEACHER') {
      router.push('/dashboard/exams');
      return;
    }
    fetchResults();
  }, [examId]);

  const fetchResults = async () => {
    try {
      const res = await fetch(`/api/exams/${examId}/results`);
      const json = await res.json();
      if (json.success) {
        setExam(json.data.exam);
        setSubmissions(json.data.submissions);
      } else {
        router.push('/dashboard/exams');
      }
    } catch {
      router.push('/dashboard/exams');
    } finally {
      setLoading(false);
    }
  };

  const flaggedCount = submissions.filter((s) => s.flagged).length;

  if (loading) {
    return (
      <div>
        <div className="skeleton" style={{ height: '60px', borderRadius: 'var(--radius)', marginBottom: '16px' }} />
        {[1, 2, 3].map((i) => (
          <div key={i} className="skeleton" style={{ height: '60px', borderRadius: 'var(--radius)', marginBottom: '8px' }} />
        ))}
      </div>
    );
  }

  if (!exam) return null;

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => router.push('/dashboard/exams')}
            style={{ marginBottom: '12px' }}
          >
            ← Orqaga
          </button>
          <h1 style={{ fontSize: '22px', fontWeight: 700 }}>📊 {exam.title} — Natijalar</h1>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
            {submissions.length} ta topshiriq · {flaggedCount > 0 && (
              <span style={{ color: 'var(--red)' }}>⚠️ {flaggedCount} ta shubhali</span>
            )}
          </p>
        </div>

        {/* Stats */}
        <div style={{ display: 'flex', gap: '12px' }}>
          <div className="card" style={{ padding: '14px 20px', textAlign: 'center', minWidth: '100px' }}>
            <div style={{ fontSize: '22px', fontWeight: 800 }}>{submissions.length}</div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Jami</div>
          </div>
          <div className="card" style={{ padding: '14px 20px', textAlign: 'center', minWidth: '100px' }}>
            <div style={{ fontSize: '22px', fontWeight: 800, color: flaggedCount > 0 ? 'var(--red)' : 'var(--green)' }}>
              {flaggedCount}
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Shubhali</div>
          </div>
        </div>
      </div>

      {/* Submissions Table */}
      {submissions.length === 0 ? (
        <div className="card" style={{ padding: '60px', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>📭</div>
          <p style={{ color: 'var(--text-muted)' }}>Hali topshiriqlar yo&apos;q</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {submissions.map((sub) => (
            <div key={sub.id}>
              {/* Submission Row */}
              <div
                className="card"
                style={{
                  padding: '16px 20px',
                  cursor: sub.violations.length > 0 ? 'pointer' : 'default',
                  borderColor: sub.flagged ? 'rgba(239, 68, 68, 0.3)' : 'var(--border)',
                  background: sub.flagged ? 'rgba(239, 68, 68, 0.02)' : 'var(--white)',
                }}
                onClick={() => {
                  if (sub.violations.length > 0) {
                    setExpandedId(expandedId === sub.id ? null : sub.id);
                  }
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: '200px' }}>
                    {/* Avatar */}
                    <div style={{
                      width: '36px', height: '36px', borderRadius: '50%', flexShrink: 0,
                      background: sub.flagged ? 'var(--red-bg)' : '#dbeafe',
                      color: sub.flagged ? 'var(--red)' : '#1e40af',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '13px', fontWeight: 600,
                    }}>
                      {sub.studentName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '14px' }}>
                        {sub.studentName}
                        {sub.flagged && (
                          <span className="badge badge-error" style={{ marginLeft: '8px', fontSize: '10px' }}>
                            ⚠️ Shubhali
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {sub.studentEmail} · Urinish #{sub.attemptNumber}
                        {sub.submittedAt && ` · ${new Date(sub.submittedAt).toLocaleString('uz-UZ')}`}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    {/* Score */}
                    {sub.score !== null && (
                      <div style={{ textAlign: 'right' }}>
                        <div style={{
                          fontSize: '18px', fontWeight: 800,
                          color: (sub.score / (sub.totalPoints || 100)) >= 0.6 ? 'var(--green)' : 'var(--red)',
                        }}>
                          {sub.score}/{sub.totalPoints}
                        </div>
                        <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                          {Math.round((sub.score / (sub.totalPoints || 100)) * 100)}%
                        </div>
                      </div>
                    )}

                    {/* Status badge */}
                    <span className={`badge ${sub.status === 'GRADED' ? 'badge-success' : 'badge-primary'}`} style={{ fontSize: '10px' }}>
                      {sub.status === 'GRADED' ? '✅ Baholangan' : '📝 Topshirilgan'}
                    </span>

                    {/* Violation count */}
                    {sub.violations.length > 0 && (
                      <span className="badge badge-warning" style={{ fontSize: '10px' }}>
                        🛡️ {sub.violations.length} qoidabuzarlik
                      </span>
                    )}

                    {/* Expand arrow */}
                    {sub.violations.length > 0 && (
                      <span style={{
                        fontSize: '12px',
                        color: 'var(--text-muted)',
                        transform: expandedId === sub.id ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                        display: 'inline-block',
                      }}>
                        ▼
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Violation Details (expanded) */}
              {expandedId === sub.id && sub.violations.length > 0 && (
                <div className="animate-fade-in" style={{
                  margin: '0 8px',
                  padding: '16px 20px',
                  background: 'var(--bg)',
                  borderRadius: '0 0 var(--radius) var(--radius)',
                  border: '1px solid var(--border)',
                  borderTop: 'none',
                }}>
                  <p style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    🛡️ Qoidabuzarlik jurnali
                  </p>
                  <div className="table-container">
                    <table>
                      <thead>
                        <tr>
                          <th>Vaqt</th>
                          <th>Turi</th>
                          <th>Darajasi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sub.violations.map((v: Violation, i: number) => (
                          <tr key={i}>
                            <td style={{ fontSize: '12px', fontVariantNumeric: 'tabular-nums' }}>
                              {new Date(v.timestamp).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                            </td>
                            <td>
                              <span style={{ fontSize: '12px' }}>
                                {violationLabels[v.type] || v.type}
                              </span>
                            </td>
                            <td>
                              <span
                                className={`badge ${v.severity === 'CRITICAL' ? 'badge-error' : 'badge-warning'}`}
                                style={{ fontSize: '10px' }}
                              >
                                {v.severity === 'CRITICAL' ? '🔴 Jiddiy' : '🟡 Ogohlantirish'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
