'use client';

import { useEffect, useState } from 'react';
import { useAppStore } from '@/store/app-store';
import { useAuthStore } from '@/store/auth-store';
import { t } from '@/lib/i18n';
import { formatDate } from '@/lib/format-date';
import { uploadFile } from '@/lib/upload-client';
import Link from 'next/link';

interface Exercise {
  id: string;
  title: string;
  content: string;
  type: 'TEXT' | 'TEST' | 'WRITING';
  fileUrl: string;
  dueDate: string;
  createdAt: string;
  subject: { name: string; color: string };
  group: { name: string };
  _count: { submissions: number };
}

export default function ExercisesPage() {
  const { locale } = useAppStore();
  const { user } = useAuthStore();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [formData, setFormData] = useState({ title: '', content: '', type: 'TEXT', groupId: '', subjectId: '', dueDate: '', fileUrl: '' });
  const [subjects, setSubjects] = useState<Array<{ id: string; name: string }>>([]);
  const [groups, setGroups] = useState<Array<{ id: string; name: string }>>([]);
  const [uploading, setUploading] = useState(false);
  const [aiQuizzes, setAiQuizzes] = useState<Array<any>>([]);

  // Edit state
  const [editExercise, setEditExercise] = useState<Exercise | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [saving, setSaving] = useState(false);

  const isTeacher = user?.role === 'TEACHER' || user?.role === 'ADMIN';

  useEffect(() => {
    fetchExercises();
    fetchAiQuizzes();
    if (isTeacher) {
      fetch('/api/subjects').then(r => r.json()).then(d => d.success && setSubjects(d.data));
      fetch('/api/groups').then(r => r.json()).then(d => d.success && setGroups(d.data));
    }
  }, []);

  const fetchAiQuizzes = async () => {
    try {
      const res = await fetch('/api/ai-quiz');
      const json = await res.json();
      if (json.success) setAiQuizzes(json.data || []);
    } catch (err) { console.error(err); }
  };

  const fetchExercises = async () => {
    try {
      const res = await fetch('/api/exercises?limit=20');
      const json = await res.json();
      if (json.success) setExercises(json.data || []);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const createExercise = async () => {
    if (!formData.title || !formData.groupId || !formData.subjectId) {
      alert("Iltimos, barcha majburiy maydonlarni to'ldiring (Sarlavha, guruh va fan)");
      return;
    }
    try {
      const res = await fetch('/api/exercises', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const json = await res.json();
      if (json.success) {
        setShowCreate(false);
        setFormData({ title: '', content: '', type: 'TEXT', groupId: '', subjectId: '', dueDate: '', fileUrl: '' });
        fetchExercises();
      } else {
        alert(json.error || "Xatolik yuz berdi");
      }
    } catch (err) { 
      console.error(err);
      alert("Tizim xatosi");
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, isEdit: boolean = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setUploading(true);
    try {
      const uploaded = await uploadFile(file);
      if (!isEdit) {
        setFormData({ ...formData, fileUrl: uploaded.url });
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Fayl yuklashda xatolik");
    } finally {
      setUploading(false);
    }
  };

  const handleEdit = (ex: Exercise) => {
    setEditExercise(ex);
    setEditTitle(ex.title);
    setEditContent(ex.content || '');
  };

  const handleUpdate = async () => {
    if (!editExercise || !editTitle.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/exercises/${editExercise.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: editTitle, content: editContent }),
      });
      const json = await res.json();
      if (json.success) {
        setEditExercise(null);
        fetchExercises();
      }
    } catch (err) { console.error(err); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Bu mashqni o'chirishni tasdiqlaysizmi?")) return;
    try {
      await fetch(`/api/exercises/${id}`, { method: 'DELETE' });
      fetchExercises();
    } catch (err) { console.error(err); }
  };

  if (loading) {
    return <div>{[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: '120px', borderRadius: 'var(--radius)', marginBottom: '12px' }} />)}</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 700 }}>✏️ {t('exercises.title', locale)}</h1>
        {isTeacher && (
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            ➕ {t('exercises.create', locale)}
          </button>
        )}
      </div>

      {/* AI Daily Quiz Section */}
      {aiQuizzes.length > 0 && (
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                width: '28px', height: '28px', borderRadius: '8px',
                background: 'linear-gradient(135deg, #8b5cf6, #6366f1)',
                fontSize: '14px',
              }}>🤖</span>
              AI Kunlik Mashqlar
            </h2>
            <Link href="/dashboard/exercises/ai-quiz" style={{ fontSize: '13px', color: '#8b5cf6', textDecoration: 'none', fontWeight: 500 }}>
              Barchasini ko&apos;rish →
            </Link>
          </div>
          <div style={{ display: 'flex', gap: '12px', overflowX: 'auto', paddingBottom: '4px' }}>
            {aiQuizzes.slice(0, 3).map((quiz: any) => {
              const isToday = new Date(quiz.date).toDateString() === new Date().toDateString();
              const pct = quiz.myScore != null && quiz.myTotalPoints ? Math.round((quiz.myScore / quiz.myTotalPoints) * 100) : null;
              return (
                <Link key={quiz.id} href={`/dashboard/exercises/ai-quiz/${quiz.id}`} style={{
                  textDecoration: 'none', color: 'inherit', minWidth: '280px', flex: '0 0 auto',
                }}>
                  <div className="card" style={{
                    padding: '18px', cursor: 'pointer',
                    borderTop: '3px solid #8b5cf6',
                    transition: 'transform 0.15s, box-shadow 0.15s',
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = 'none'; }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                      <span style={{
                        width: '32px', height: '32px', borderRadius: '8px',
                        background: 'linear-gradient(135deg, #8b5cf6, #6366f1)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '16px',
                      }}>🤖</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '13px', fontWeight: 600 }}>{quiz.subject?.name}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                          {quiz._count?.questions || 0} savol
                        </div>
                      </div>
                      {isToday && <span className="badge" style={{ fontSize: '10px', background: 'rgba(16,185,129,0.1)', color: '#10b981' }}>⚡ Bugun</span>}
                    </div>
                    {quiz.completed ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ flex: 1, height: '6px', background: 'var(--bg)', borderRadius: '99px', overflow: 'hidden' }}>
                          <div style={{
                            height: '100%', width: `${pct}%`,
                            background: pct != null && pct >= 70 ? '#10b981' : '#f59e0b',
                            borderRadius: '99px',
                          }} />
                        </div>
                        <span style={{ fontSize: '12px', fontWeight: 700, color: pct != null && pct >= 70 ? '#10b981' : '#f59e0b' }}>{pct}%</span>
                      </div>
                    ) : (
                      <div style={{
                        padding: '6px 12px', borderRadius: '8px', textAlign: 'center',
                        background: 'linear-gradient(135deg, rgba(139,92,246,0.1), rgba(99,102,241,0.1))',
                        color: '#8b5cf6', fontSize: '12px', fontWeight: 600,
                      }}>
                        Boshlash 🚀
                      </div>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Create Modal */}
      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal-content" style={{ padding: '28px' }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontWeight: 700, marginBottom: '20px' }}>➕ {t('exercises.create', locale)}</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <input className="input" placeholder="Mashq sarlavhasi" value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })} />
              
              <select className="input" value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}>
                <option value="TEXT">📄 Oddiy Mashq (Matn/Fayl)</option>
                <option value="TEST">✅ Test (A,B,C,D)</option>
                <option value="WRITING">✍️ Yozma (Qisqa javob)</option>
              </select>

              <textarea className="input" placeholder="Mashq matni yoki ta'rifi" value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })} rows={4} style={{ resize: 'vertical' }} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <select className="input" value={formData.subjectId}
                  onChange={(e) => setFormData({ ...formData, subjectId: e.target.value })}>
                  <option value="">Fan tanlang</option>
                  {subjects?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <select className="input" value={formData.groupId}
                  onChange={(e) => setFormData({ ...formData, groupId: e.target.value })}>
                  <option value="">Guruh tanlang</option>
                  {groups?.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>{t('exercises.due.date', locale)}</label>
                <input type="datetime-local" className="input" value={formData.dueDate}
                  onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })} />
              </div>
              
              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>Biriktirilgan fayl (ixtiyoriy)</label>
                <input type="file" className="input" style={{ padding: '8px' }} onChange={(e) => handleFileUpload(e, false)} disabled={uploading} />
                {uploading && <span style={{ fontSize: '12px', color: 'var(--primary)', marginTop: '4px', display: 'block' }}>Yuklanmoqda...</span>}
                {formData.fileUrl && <span style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px', display: 'block' }}>Fayl yuklandi: {formData.fileUrl.split('/').pop()}</span>}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button className="btn btn-secondary" onClick={() => setShowCreate(false)}>{t('common.cancel', locale)}</button>
              <button className="btn btn-primary" onClick={createExercise} disabled={uploading}>{t('common.save', locale)}</button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editExercise && (
        <div className="modal-overlay" onClick={() => setEditExercise(null)}>
          <div className="modal-content" style={{ padding: '28px' }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontWeight: 700, marginBottom: '20px' }}>✏️ Mashqni tahrirlash</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>Sarlavha</label>
                <input className="input" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>Matn / Ta'rif</label>
                <textarea className="input" value={editContent} onChange={(e) => setEditContent(e.target.value)} rows={4} style={{ resize: 'vertical' }} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button className="btn btn-secondary" onClick={() => setEditExercise(null)}>{t('common.cancel', locale)}</button>
              <button className="btn btn-primary" onClick={handleUpdate} disabled={saving}>
                {saving ? '⏳ Saqlanmoqda...' : '💾 Saqlash'}
              </button>
            </div>
          </div>
        </div>
      )}

      {exercises.length === 0 ? (
        <div className="card" style={{ padding: '60px', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>✏️</div>
          <p style={{ color: 'var(--text-muted)' }}>{t('exercises.no.exercises', locale)}</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {exercises.map((ex) => (
            <div key={ex.id} className="card" style={{ padding: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h3 style={{ fontWeight: 700, fontSize: '16px', marginBottom: '6px' }}>{ex.title}</h3>
                  {ex.content && <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '10px', maxWidth: '600px' }}>{ex.content}</p>}
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <span className="badge badge-primary" style={{ fontSize: '11px' }}>{ex.subject?.name || 'Fan'}</span>
                    <span className="badge" style={{ fontSize: '11px', background: 'var(--bg)', color: 'var(--text-muted)' }}>
                      {ex.group?.name || 'Guruh'}
                    </span>
                    <span className="badge" style={{ fontSize: '11px', background: 'var(--bg)', color: 'var(--text-muted)' }}>
                      📊 {ex._count?.submissions || 0} javob
                    </span>
                    {ex.dueDate && (
                      <span className={`badge ${new Date(ex.dueDate) < new Date() ? 'badge-error' : 'badge-warning'}`} style={{ fontSize: '11px' }}>
                        📅 {formatDate(ex.dueDate, 'dd.MM.yyyy', locale)}
                      </span>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  {isTeacher && (
                    <>
                      {ex.type !== 'TEXT' && (
                        <Link href={`/dashboard/exercises/${ex.id}/questions`} className="btn btn-sm btn-primary" style={{ textDecoration: 'none' }}>
                          Savollar 📝
                        </Link>
                      )}
                      <button className="btn btn-sm btn-ghost" onClick={() => handleEdit(ex)} title="Tahrirlash">✏️</button>
                      <button className="btn btn-sm btn-ghost" onClick={() => handleDelete(ex.id)} title="O'chirish">🗑️</button>
                    </>
                  )}
                  {user?.role === 'STUDENT' && (
                    <Link href={`/dashboard/exercises/${ex.id}`} className="btn btn-sm btn-primary" style={{ textDecoration: 'none' }}>
                      Javob berish ✍️
                    </Link>
                  )}
                  {ex.fileUrl && (
                    <a href={ex.fileUrl} download className="btn btn-sm btn-secondary" style={{ textDecoration: 'none' }}>📥</a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
