'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/store/app-store';
import { useAuthStore } from '@/store/auth-store';
import { t } from '@/lib/i18n';
import { formatDate } from '@/lib/format-date';

interface Exam {
  id: string;
  title: string;
  description: string;
  type: 'TEST' | 'WRITING';
  startTime: string;
  endTime: string;
  duration: number;
  attemptLimit: number;
  totalPoints: number;
  isPublished: boolean;
  subject: { name: string; color: string };
  group: { name: string };
  _count: { questions: number; submissions: number };
}

export default function ExamsPage() {
  const { locale } = useAppStore();
  const { user } = useAuthStore();
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [formData, setFormData] = useState({
    title: '', description: '', type: 'TEST' as 'TEST' | 'WRITING',
    groupId: '', subjectId: '', startTime: '', endTime: '',
    duration: 60, attemptLimit: 1, totalPoints: 100,
  });
  const [subjects, setSubjects] = useState<Array<{ id: string; name: string }>>([]);
  const [groups, setGroups] = useState<Array<{ id: string; name: string }>>([]);

  useEffect(() => {
    fetchExams();
    if (user?.role === 'TEACHER') {
      fetch('/api/subjects').then(r => r.json()).then(d => d.success && setSubjects(d.data));
      fetch('/api/groups').then(r => r.json()).then(d => d.success && setGroups(d.data));
    }
  }, [page]);

  const fetchExams = async () => {
    try {
      const res = await fetch(`/api/exams?page=${page}&limit=10`);
      const json = await res.json();
      if (json.success) {
        setExams(json.data || []);
        setTotalPages(json.pagination?.totalPages || 1);
      }
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const createExam = async () => {
    if (!formData.title || !formData.groupId || !formData.subjectId || !formData.startTime || !formData.endTime || !formData.duration) {
      alert("Iltimos, barcha majburiy maydonlarni to'ldiring (Sana, guruh, fan va vaqt)");
      return;
    }
    try {
      const res = await fetch('/api/exams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, isPublished: true }),
      });
      const json = await res.json();
      if (json.success) {
        setShowCreate(false);
        setFormData({ title: '', description: '', type: 'TEST', groupId: '', subjectId: '', startTime: '', endTime: '', duration: 60, attemptLimit: 1, totalPoints: 100 });
        fetchExams();
      } else {
        alert(json.error || "Xatolik yuz berdi");
      }
    } catch (err) { 
      console.error(err);
      alert("Tizim xatosi yuz berdi"); 
    }
  };

  const getStatus = (exam: Exam) => {
    const now = new Date();
    const start = new Date(exam.startTime);
    const end = new Date(exam.endTime);
    if (now < start) return { label: '⏳ Kutilmoqda', class: 'badge-primary' };
    if (now >= start && now <= end) return { label: '🟢 Faol', class: 'badge-success' };
    return { label: '🔴 Tugagan', class: 'badge-error' };
  };

  if (loading) {
    return <div>{[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: '100px', borderRadius: 'var(--radius)', marginBottom: '12px' }} />)}</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 700 }}>📝 {t('exams.title', locale)}</h1>
        {user?.role === 'TEACHER' && (
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            ➕ {t('exams.create', locale)}
          </button>
        )}
      </div>

      {/* Create Exam Modal */}
      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal-content" style={{ padding: '28px', maxWidth: '600px' }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontWeight: 700, marginBottom: '20px' }}>➕ {t('exams.create', locale)}</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <input className="input" placeholder={t('library.file.title', locale)} value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })} />
              <textarea className="input" placeholder={t('library.file.description', locale)} value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })} rows={2} style={{ resize: 'vertical' }} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <select className="input" value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value as 'TEST' | 'WRITING' })}>
                  <option value="TEST">{t('exams.type.test', locale)}</option>
                  <option value="WRITING">{t('exams.type.writing', locale)}</option>
                </select>
                <select className="input" value={formData.subjectId}
                  onChange={(e) => setFormData({ ...formData, subjectId: e.target.value })}>
                  <option value="">Fan tanlang</option>
                  {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <select className="input" value={formData.groupId}
                onChange={(e) => setFormData({ ...formData, groupId: e.target.value })}>
                <option value="">Guruh tanlang</option>
                {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>{t('exams.start.time', locale)}</label>
                  <input type="datetime-local" className="input" value={formData.startTime}
                    onChange={(e) => setFormData({ ...formData, startTime: e.target.value })} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>{t('exams.end.time', locale)}</label>
                  <input type="datetime-local" className="input" value={formData.endTime}
                    onChange={(e) => setFormData({ ...formData, endTime: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>{t('exams.duration', locale)} (min)</label>
                  <input type="number" className="input" value={formData.duration || ''}
                    onChange={(e) => setFormData({ ...formData, duration: parseInt(e.target.value) || 0 })} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>{t('exams.attempts', locale)}</label>
                  <input type="number" className="input" value={formData.attemptLimit || ''}
                    onChange={(e) => setFormData({ ...formData, attemptLimit: parseInt(e.target.value) || 0 })} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>Max {t('exams.score', locale)}</label>
                  <input type="number" className="input" value={formData.totalPoints || ''}
                    onChange={(e) => setFormData({ ...formData, totalPoints: parseInt(e.target.value) || 0 })} />
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button className="btn btn-secondary" onClick={() => setShowCreate(false)}>{t('common.cancel', locale)}</button>
              <button className="btn btn-primary" onClick={createExam}>{t('common.save', locale)}</button>
            </div>
          </div>
        </div>
      )}

      {exams.length === 0 ? (
        <div className="card" style={{ padding: '60px', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>📝</div>
          <p style={{ color: 'var(--text-muted)' }}>{t('exams.no.exams', locale)}</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {exams.map((exam) => {
            const status = getStatus(exam);
            return (
              <div key={exam.id} className="card" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                  <div style={{ flex: 1, minWidth: '250px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                      <h3 style={{ fontWeight: 700, fontSize: '16px' }}>{exam.title}</h3>
                      <span className={`badge ${status.class}`} style={{ fontSize: '11px' }}>{status.label}</span>
                    </div>
                    {exam.description && (
                      <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '10px' }}>{exam.description}</p>
                    )}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <span className="badge badge-primary" style={{ fontSize: '11px' }}>{exam.subject.name}</span>
                      <span className="badge" style={{ fontSize: '11px', background: exam.type === 'TEST' ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)', color: exam.type === 'TEST' ? 'var(--success)' : 'var(--warning)' }}>
                        {exam.type === 'TEST' ? `✅ ${t('exams.type.test', locale)}` : `✍️ ${t('exams.type.writing', locale)}`}
                      </span>
                      <span className="badge" style={{ fontSize: '11px', background: 'var(--bg)', color: 'var(--text-muted)' }}>
                        ⏱️ {exam.duration} min
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
                    <div style={{ textAlign: 'right', fontSize: '12px', color: 'var(--text-muted)' }}>
                      <div>📅 {formatDate(exam.startTime, 'dd.MM.yyyy', locale)}</div>
                      <div>⏰ {formatDate(exam.startTime, 'HH:mm', locale)} - {formatDate(exam.endTime, 'HH:mm', locale)}</div>
                      <div style={{ marginTop: '4px' }}>📊 {exam._count.questions} savol · {exam._count.submissions} topshiriq</div>
                    </div>
                    {user?.role === 'STUDENT' && status.class === 'badge-success' && (
                      <Link href={`/dashboard/exams/${exam.id}`} className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>
                        🚀 {t('exams.take', locale)}
                      </Link>
                    )}
                    {user?.role === 'TEACHER' && (
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <a href={`/dashboard/exams/${exam.id}/questions`} className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>
                          ❓ Savollar
                        </a>
                        <a href={`/dashboard/exams/${exam.id}/results`} className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>
                          📊 Natijalar ({exam._count.submissions})
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginTop: '24px' }}>
          <button className="btn btn-sm btn-secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>← {t('common.previous', locale)}</button>
          <span style={{ padding: '6px 14px', fontSize: '14px', color: 'var(--text-secondary)' }}>{page} / {totalPages}</span>
          <button className="btn btn-sm btn-secondary" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>{t('common.next', locale)} →</button>
        </div>
      )}
    </div>
  );
}
