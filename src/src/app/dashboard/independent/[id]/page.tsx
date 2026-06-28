'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAppStore } from '@/store/app-store';
import { useAuthStore } from '@/store/auth-store';
import { formatDate } from '@/lib/format-date';

interface WorkData {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  totalPoints: number;
  createdBy: string;
  topic: { id: string; title: string; subject: { name: string; color: string }; group: { name: string } };
  mySubmission?: { id: string; content: string; fileUrl: string | null; grade: number | null; status: string; feedback: string | null; plagiarismScore: number | null; createdAt: string } | null;
  resourcesCompleted?: boolean;
  submissions?: Array<{
    id: string;
    content: string;
    fileUrl: string | null;
    grade: number | null;
    status: string;
    feedback: string | null;
    plagiarismScore: number | null;
    createdAt: string;
    student: { user: { id: string; name: string }; id: string };
  }>;
  commentsByTarget?: Record<string, CommentItem[]>;
}

interface CommentItem {
  id: string;
  content: string;
  createdAt: string;
  user: { name: string; role: string };
}

export default function IndependentWorkPage() {
  const params = useParams();
  const router = useRouter();
  const { locale } = useAppStore();
  const { user } = useAuthStore();
  const workId = params.id as string;
  const isTeacher = user?.role === 'TEACHER';
  const isStudent = user?.role === 'STUDENT';

  const [loading, setLoading] = useState(true);
  const [work, setWork] = useState<WorkData | null>(null);
  const [submissionContent, setSubmissionContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [gradeInput, setGradeInput] = useState('');
  const [feedbackInput, setFeedbackInput] = useState('');
  const [gradingId, setGradingId] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [activeSubId, setActiveSubId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => { fetchWork(); }, [workId]);

  const fetchWork = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/independent/${workId}`);
      const json = await res.json();
      if (json.success) {
        setWork(json.data);
        if (json.data.mySubmission) setSubmissionContent(json.data.mySubmission.content || '');
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleSubmit = async () => {
    if (!submissionContent.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/independent/${workId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: submissionContent }),
      });
      const json = await res.json();
      if (json.success) {
        showToast('success', 'Topshirildi!');
        fetchWork();
      } else {
        showToast('error', json.error || 'Xatolik');
      }
    } catch (e) { showToast('error', 'Xatolik yuz berdi'); }
    finally { setSubmitting(false); }
  };

  const handleGrade = async (studentId: string) => {
    if (!gradeInput) return;
    try {
      const res = await fetch(`/api/independent/${workId}/grade`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, grade: parseFloat(gradeInput), feedback: feedbackInput || null }),
      });
      const json = await res.json();
      if (json.success) {
        showToast('success', 'Baholandi!');
        setGradingId(null);
        setGradeInput('');
        setFeedbackInput('');
        fetchWork();
      }
    } catch (e) { showToast('error', 'Xatolik'); }
  };

  const fetchComments = async (targetId: string) => {
    try {
      const res = await fetch(`/api/comments?targetType=independent_submission&targetId=${targetId}`);
      const json = await res.json();
      if (json.success) setComments(json.data || []);
    } catch (e) { console.error(e); }
  };

  const sendComment = async (targetId: string) => {
    if (!comment.trim()) return;
    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetType: 'independent_submission', targetId, content: comment }),
      });
      const json = await res.json();
      if (json.success) {
        setComment('');
        fetchComments(targetId);
      }
    } catch (e) { console.error(e); }
  };

  const openComments = (subId: string) => {
    setActiveSubId(subId);
    fetchComments(subId);
  };

  if (loading || !work) {
    return (
      <div>
        <div className="skeleton" style={{ height: '200px', borderRadius: 'var(--radius)', marginBottom: '16px' }} />
        <div className="skeleton" style={{ height: '300px', borderRadius: 'var(--radius)' }} />
      </div>
    );
  }

  const isPastDue = new Date() > new Date(work.dueDate);

  return (
    <div>
      <button className="btn btn-ghost btn-sm" onClick={() => router.back()} style={{ marginBottom: '12px' }}>
        ← Ortga
      </button>

      {/* Work Info */}
      <div className="card" style={{ padding: '24px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
          <span className="badge" style={{ fontSize: '11px', background: `${work.topic.subject.color}15`, color: work.topic.subject.color }}>{work.topic.subject.name}</span>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{work.topic.group.name} · {work.topic.title}</span>
        </div>
        <h1 style={{ fontSize: '22px', fontWeight: 700, marginBottom: '12px' }}>📖 {work.title}</h1>
        <div style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: '1.7', marginBottom: '16px', whiteSpace: 'pre-wrap' }}>{work.description}</div>
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '13px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: isPastDue ? '#ef4444' : 'var(--text-muted)' }}>
            📅 Muddat: <strong>{formatDate(work.dueDate, 'dd.MM.yyyy HH:mm', locale)}</strong>
            {isPastDue && <span className="badge badge-error" style={{ fontSize: '10px' }}>Muddat tugagan</span>}
          </div>
          <div style={{ color: 'var(--text-muted)' }}>🎯 Max ball: <strong>{work.totalPoints}</strong></div>
        </div>
      </div>

      {/* Student View: Submit */}
      {isStudent && (
        <div className="card" style={{ padding: '24px', marginBottom: '20px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '14px' }}>✍️ Javobingiz</h2>

          {work.resourcesCompleted === false && (
            <div style={{ padding: '16px', borderRadius: 'var(--radius)', background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.2)', color: '#8b5cf6', fontSize: '13px', marginBottom: '14px' }}>
              🔒 Avval barcha resurslarni o&apos;zlashtiring
            </div>
          )}

          {work.mySubmission?.status === 'GRADED' ? (
            <div>
              <div style={{ padding: '16px', borderRadius: 'var(--radius)', background: 'rgba(34,197,94,0.06)', border: '1px solid rgba(34,197,94,0.2)', marginBottom: '12px' }}>
                <div style={{ fontSize: '14px', fontWeight: 600, color: '#22c55e', marginBottom: '4px' }}>✅ Baholangan — {work.mySubmission.grade}/{work.totalPoints}</div>
                {work.mySubmission.feedback && <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>💬 {work.mySubmission.feedback}</p>}
              </div>
              <div style={{ padding: '14px', borderRadius: 'var(--radius)', background: 'var(--bg)', fontSize: '14px', lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>{work.mySubmission.content}</div>

              {/* Comments for student */}
              <div style={{ marginTop: '16px' }}>
                <button className="btn btn-sm btn-secondary" onClick={() => openComments(work.mySubmission!.id)}>
                  💬 Izohlar
                </button>
                {activeSubId === work.mySubmission.id && (
                  <div style={{ marginTop: '12px' }}>
                    <div style={{ maxHeight: '200px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '8px' }}>
                      {comments.map(c => (
                        <div key={c.id} style={{ padding: '8px 12px', borderRadius: '8px', background: c.user.role === 'TEACHER' ? 'rgba(99,102,241,0.06)' : 'var(--bg)', fontSize: '13px' }}>
                          <strong style={{ fontSize: '11px', color: c.user.role === 'TEACHER' ? '#6366f1' : 'var(--text-muted)' }}>{c.user.name}</strong>
                          <p style={{ margin: '2px 0 0' }}>{c.content}</p>
                        </div>
                      ))}
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input className="input" value={comment} onChange={e => setComment(e.target.value)} placeholder="Izoh yozing..." style={{ flex: 1 }} onKeyDown={e => e.key === 'Enter' && sendComment(work.mySubmission!.id)} />
                      <button className="btn btn-primary btn-sm" onClick={() => sendComment(work.mySubmission!.id)}>↑</button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div>
              <textarea className="input" value={submissionContent} onChange={e => setSubmissionContent(e.target.value)}
                rows={8} style={{ resize: 'vertical', marginBottom: '12px', width: '100%' }}
                placeholder="Javobingizni shu yerga yozing..."
                disabled={work.resourcesCompleted === false || isPastDue} />
              <button className="btn btn-primary" onClick={handleSubmit}
                disabled={submitting || !submissionContent.trim() || work.resourcesCompleted === false || isPastDue}>
                {submitting ? '⏳ Topshirilmoqda...' : work.mySubmission ? '🔄 Qayta topshirish' : '📤 Topshirish'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Teacher View: Submissions */}
      {isTeacher && work.submissions && (
        <div>
          <h2 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '14px' }}>📋 Topshiriqlar ({work.submissions.length})</h2>
          {work.submissions.length === 0 ? (
            <div className="card" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <p>Hali hech kim topshirmagan</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {work.submissions.map(sub => (
                <div key={sub.id} className="card" style={{ padding: '20px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#dbeafe', color: '#1e40af', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 600 }}>
                        {sub.student.user.name.charAt(0)}
                      </div>
                      <div>
                        <div style={{ fontWeight: 500, fontSize: '14px' }}>{sub.student.user.name}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{formatDate(sub.createdAt, 'dd.MM.yyyy HH:mm', locale)}</div>
                      </div>
                    </div>
                    <span className={`badge ${sub.status === 'GRADED' ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: '11px' }}>
                      {sub.status === 'GRADED' ? `✅ ${sub.grade}/${work.totalPoints}` : '⏳ Baholanmagan'}
                    </span>
                  </div>

                  <div style={{ padding: '12px', borderRadius: '8px', background: 'var(--bg)', fontSize: '13px', lineHeight: '1.6', marginBottom: '12px', whiteSpace: 'pre-wrap', maxHeight: '200px', overflowY: 'auto' }}>
                    {sub.content}
                  </div>
                  {sub.fileUrl && <a href={sub.fileUrl} target="_blank" rel="noreferrer" style={{ fontSize: '12px', color: 'var(--primary)' }}>📎 Biriktirilgan fayl</a>}

                  {/* Grade Form */}
                  {sub.status !== 'GRADED' && (
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end', marginTop: '10px', flexWrap: 'wrap' }}>
                      <div>
                        <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Ball (max {work.totalPoints})</label>
                        <input type="number" className="input" value={gradingId === sub.id ? gradeInput : ''} onChange={e => { setGradingId(sub.id); setGradeInput(e.target.value); }}
                          style={{ width: '80px' }} min={0} max={work.totalPoints} onFocus={() => setGradingId(sub.id)} />
                      </div>
                      <div style={{ flex: 1, minWidth: '150px' }}>
                        <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Izoh (ixtiyoriy)</label>
                        <input className="input" value={gradingId === sub.id ? feedbackInput : ''} onChange={e => { setGradingId(sub.id); setFeedbackInput(e.target.value); }}
                          placeholder="Fikr bildiring..." onFocus={() => setGradingId(sub.id)} />
                      </div>
                      <button className="btn btn-primary btn-sm" onClick={() => handleGrade(sub.student.id)} disabled={gradingId !== sub.id || !gradeInput}>
                        ✅ Baholash
                      </button>
                    </div>
                  )}

                  {/* Comments */}
                  <div style={{ marginTop: '12px', borderTop: '1px solid var(--border)', paddingTop: '12px' }}>
                    <button className="btn btn-sm btn-ghost" onClick={() => openComments(sub.id)} style={{ fontSize: '12px' }}>
                      💬 Izohlar {work.commentsByTarget?.[sub.id] ? `(${work.commentsByTarget[sub.id].length})` : ''}
                    </button>
                    {activeSubId === sub.id && (
                      <div style={{ marginTop: '8px' }}>
                        <div style={{ maxHeight: '200px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '8px' }}>
                          {comments.map(c => (
                            <div key={c.id} style={{ padding: '8px 12px', borderRadius: '8px', background: c.user.role === 'TEACHER' ? 'rgba(99,102,241,0.06)' : 'var(--bg)', fontSize: '13px' }}>
                              <strong style={{ fontSize: '11px', color: c.user.role === 'TEACHER' ? '#6366f1' : 'var(--text-muted)' }}>{c.user.name}</strong>
                              <p style={{ margin: '2px 0 0' }}>{c.content}</p>
                            </div>
                          ))}
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <input className="input" value={comment} onChange={e => setComment(e.target.value)} placeholder="Izoh yozing..." style={{ flex: 1 }} onKeyDown={e => e.key === 'Enter' && sendComment(sub.id)} />
                          <button className="btn btn-primary btn-sm" onClick={() => sendComment(sub.id)}>↑</button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {toast && <div className={`toast toast-${toast.type}`}>{toast.message}</div>}
    </div>
  );
}
