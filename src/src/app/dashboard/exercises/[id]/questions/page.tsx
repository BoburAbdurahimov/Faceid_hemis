'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAppStore } from '@/store/app-store';
import { t } from '@/lib/i18n';
import { uploadFile } from '@/lib/upload-client';

interface Question {
  id: string;
  type: 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'SHORT_ANSWER';
  content: string;
  options?: string[];
  correctAnswer?: string;
  points: number;
  order: number;
  fileUrl?: string;
}

interface Exercise {
  id: string;
  title: string;
  type: 'TEXT' | 'TEST' | 'WRITING';
  questions: Question[];
}

const QUESTION_TYPES = [
  { value: 'MULTIPLE_CHOICE', label: '📋 Ko\'p tanlovli' },
  { value: 'TRUE_FALSE', label: '✅ Ha / Yo\'q' },
  { value: 'SHORT_ANSWER', label: '✏️ Qisqa javob' },
];

export default function ExerciseQuestionsPage() {
  const params = useParams();
  const router = useRouter();
  const { locale } = useAppStore();
  const exerciseId = params.id as string;

  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    type: 'MULTIPLE_CHOICE' as Question['type'],
    content: '',
    options: ['', '', '', ''],
    correctAnswer: '',
    points: 10,
    fileUrl: '',
  });

  useEffect(() => { fetchExercise(); }, []);

  const fetchExercise = async () => {
    try {
      const res = await fetch(`/api/exercises/${exerciseId}`);
      const json = await res.json();
      if (json.success) setExercise(json.data);
      else router.push('/dashboard/exercises');
    } catch { router.push('/dashboard/exercises'); }
    finally { setLoading(false); }
  };

  const addQuestion = async () => {
    if (!form.content.trim()) return;
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        type: form.type,
        content: form.content,
        points: form.points,
        order: (exercise?.questions.length || 0),
        fileUrl: form.fileUrl || undefined,
      };
      if (form.type === 'MULTIPLE_CHOICE') {
        payload.options = form.options.filter(o => o.trim());
        payload.correctAnswer = form.correctAnswer;
      } else if (form.type === 'TRUE_FALSE') {
        payload.options = ["Ha", "Yo'q"];
        payload.correctAnswer = form.correctAnswer;
      }

      const res = await fetch(`/api/exercises/${exerciseId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addQuestion: payload }),
      });
      const json = await res.json();
      if (json.success) {
        setShowAdd(false);
        setForm({ type: 'MULTIPLE_CHOICE', content: '', options: ['', '', '', ''], correctAnswer: '', points: 10, fileUrl: '' });
        fetchExercise();
      }
    } catch (err) { console.error(err); }
    finally { setSaving(false); }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setUploading(true);
    try {
      const uploaded = await uploadFile(file);
      setForm({ ...form, fileUrl: uploaded.url });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Fayl yuklashda xatolik");
    } finally {
      setUploading(false);
    }
  };

  const deleteQuestion = async (qId: string) => {
    if (!confirm('Savolni o\'chirishni tasdiqlaysizmi?')) return;
    try {
      await fetch(`/api/exercises/${exerciseId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deleteQuestion: qId }),
      });
      fetchExercise();
    } catch (err) { console.error(err); }
  };

  if (loading) return <div className="skeleton" style={{ height: '400px', borderRadius: 'var(--radius)' }} />;
  if (!exercise) return null;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <button className="btn btn-ghost btn-sm" onClick={() => router.push('/dashboard/exercises')} style={{ marginBottom: '8px' }}>
            ← Orqaga
          </button>
          <h1 style={{ fontSize: '22px', fontWeight: 700 }}>❓ {exercise.title} — Savollar</h1>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>
            {exercise.questions.length} ta savol
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}>
          ➕ Savol qo'shish
        </button>
      </div>

      {/* Add Question Modal */}
      {showAdd && (
        <div className="modal-overlay" onClick={() => setShowAdd(false)}>
          <div className="modal-content" style={{ padding: '28px', maxWidth: '600px' }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontWeight: 700, marginBottom: '20px' }}>➕ Savol qo'shish</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>Savol turi</label>
                <select className="input" value={form.type}
                  onChange={e => setForm({ ...form, type: e.target.value as Question['type'], correctAnswer: '', options: ['', '', '', ''] })}>
                  {QUESTION_TYPES.map(qt => <option key={qt.value} value={qt.value}>{qt.label}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>Savol matni *</label>
                <textarea className="input" rows={3} placeholder="Savolni yozing..." value={form.content}
                  onChange={e => setForm({ ...form, content: e.target.value })} style={{ resize: 'vertical' }} />
              </div>

              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>Rasm yoki Fayl (ixtiyoriy)</label>
                <input type="file" className="input" style={{ padding: '8px' }} onChange={handleFileUpload} disabled={uploading} accept="image/*,.pdf" />
                {uploading && <span style={{ fontSize: '12px', color: 'var(--primary)', marginTop: '4px', display: 'block' }}>Yuklanmoqda...</span>}
                {form.fileUrl && (
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px', display: 'block' }}>
                    Fayl yuklandi: <a href={form.fileUrl} target="_blank" rel="noreferrer" style={{color: 'var(--primary)'}}>{form.fileUrl.split('/').pop()}</a>
                  </span>
                )}
              </div>

              {form.type === 'MULTIPLE_CHOICE' && (
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px', display: 'block' }}>Variantlar (to'g'ri javobni belgilang)</label>
                  {form.options.map((opt, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                      <input type="radio" name="correct" checked={form.correctAnswer === opt && opt !== ''}
                        onChange={() => opt && setForm({ ...form, correctAnswer: opt })}
                        style={{ accentColor: 'var(--primary)', flexShrink: 0 }} />
                      <input className="input" value={opt} placeholder={`Variant ${String.fromCharCode(65 + i)}`}
                        onChange={e => {
                          const newOpts = [...form.options];
                          newOpts[i] = e.target.value;
                          setForm({ ...form, options: newOpts, correctAnswer: form.correctAnswer === opt ? e.target.value : form.correctAnswer });
                        }} />
                    </div>
                  ))}
                </div>
              )}

              {form.type === 'TRUE_FALSE' && (
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px', display: 'block' }}>To'g'ri javob</label>
                  <div style={{ display: 'flex', gap: '12px' }}>
                    {["Ha", "Yo'q"].map(opt => (
                      <button key={opt} className={`btn ${form.correctAnswer === opt ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ flex: 1 }} onClick={() => setForm({ ...form, correctAnswer: opt })}>
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>Ball</label>
                <input type="number" className="input" value={form.points} min={1} max={100}
                  onChange={e => setForm({ ...form, points: parseInt(e.target.value) || 1 })} style={{ width: '120px' }} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button className="btn btn-secondary" onClick={() => setShowAdd(false)}>{t('common.cancel', locale)}</button>
              <button className="btn btn-primary" onClick={addQuestion} disabled={saving}>
                {saving ? '⏳' : '➕'} {t('common.save', locale)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Questions List */}
      {exercise.questions.length === 0 ? (
        <div className="card" style={{ padding: '60px', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>❓</div>
          <p style={{ color: 'var(--text-muted)' }}>Hali savollar qo'shilmagan</p>
          <button className="btn btn-primary" style={{ marginTop: '16px' }} onClick={() => setShowAdd(true)}>
            ➕ Birinchi savolni qo'shish
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {exercise.questions.sort((a, b) => a.order - b.order).map((q, i) => (
            <div key={q.id} className="card" style={{ padding: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                    <span style={{
                      width: '28px', height: '28px', borderRadius: '8px', background: 'var(--primary)',
                      color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '13px', fontWeight: 700, flexShrink: 0,
                    }}>{i + 1}</span>
                    <span className="badge badge-primary" style={{ fontSize: '11px' }}>
                      {QUESTION_TYPES.find(t => t.value === q.type)?.label}
                    </span>
                    <span className="badge" style={{ fontSize: '11px', background: 'var(--bg)', color: 'var(--text-muted)' }}>
                      {q.points} ball
                    </span>
                  </div>
                  <p style={{ fontSize: '15px', fontWeight: 500, marginBottom: '10px' }}>{q.content}</p>

                  {q.fileUrl && (
                    <div style={{ marginBottom: '12px' }}>
                      {q.fileUrl.match(/\.(jpeg|jpg|gif|png|webp)$/i) ? (
                        <img src={q.fileUrl} alt="Savol rasmi" style={{ maxWidth: '100%', maxHeight: '200px', borderRadius: '8px', objectFit: 'contain' }} />
                      ) : (
                        <a href={q.fileUrl} target="_blank" rel="noreferrer" className="btn btn-sm btn-secondary" style={{ textDecoration: 'none', display: 'inline-flex' }}>
                          📄 Biriktirilgan faylni ko&apos;rish
                        </a>
                      )}
                    </div>
                  )}

                  {q.options && q.options.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {q.options.map((opt, j) => (
                        <span key={j} className={`badge ${opt === q.correctAnswer ? 'badge-success' : ''}`}
                          style={{ fontSize: '12px', background: opt === q.correctAnswer ? 'rgba(16,185,129,0.12)' : 'var(--bg)' }}>
                          {opt === q.correctAnswer ? '✅ ' : ''}{opt}
                        </span>
                      ))}
                    </div>
                  )}
                  {q.type === 'SHORT_ANSWER' && (
                    <p style={{ fontSize: '12px', color: 'var(--text-muted)', fontStyle: 'italic' }}>Ochiq javob</p>
                  )}
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => deleteQuestion(q.id)}
                  style={{ color: 'var(--error)', flexShrink: 0 }}>
                  🗑️
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {exercise.questions.length > 0 && (
        <div className="card" style={{ padding: '16px', marginTop: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '14px', fontWeight: 600 }}>
            Jami ball: {exercise.questions.reduce((s, q) => s + q.points, 0)}
          </span>
          <button className="btn btn-primary" onClick={() => setShowAdd(true)}>
            ➕ Savol qo'shish
          </button>
        </div>
      )}
    </div>
  );
}
