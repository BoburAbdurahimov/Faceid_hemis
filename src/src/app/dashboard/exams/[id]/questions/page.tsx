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

interface Exam {
  id: string;
  title: string;
  type: 'TEST' | 'WRITING';
  questions: Question[];
}

const QUESTION_TYPES = [
  { value: 'MULTIPLE_CHOICE', label: '📋 Ko\'p tanlovli' },
  { value: 'TRUE_FALSE', label: '✅ Ha / Yo\'q' },
  { value: 'SHORT_ANSWER', label: '✏️ Qisqa javob' },
];

export default function ExamQuestionsPage() {
  const params = useParams();
  const router = useRouter();
  const { locale } = useAppStore();
  const examId = params.id as string;

  const [exam, setExam] = useState<Exam | null>(null);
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

  // Bulk import
  const [showBulk, setShowBulk] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkParsed, setBulkParsed] = useState<Array<{ type: string; content: string; options: string[]; correctAnswer: string; points: number }>>([]);
  const [bulkErrors, setBulkErrors] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [parsing, setParsing] = useState(false);

  useEffect(() => { fetchExam(); }, []);

  const fetchExam = async () => {
    try {
      const res = await fetch(`/api/exams/${examId}`);
      const json = await res.json();
      if (json.success) setExam(json.data);
      else router.push('/dashboard/exams');
    } catch { router.push('/dashboard/exams'); }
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
        order: (exam?.questions.length || 0),
        fileUrl: form.fileUrl || undefined,
      };
      if (form.type === 'MULTIPLE_CHOICE') {
        payload.options = form.options.filter(o => o.trim());
        payload.correctAnswer = form.correctAnswer;
      } else if (form.type === 'TRUE_FALSE') {
        payload.options = ["Ha", "Yo'q"];
        payload.correctAnswer = form.correctAnswer;
      }

      const res = await fetch(`/api/exams/${examId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addQuestion: payload }),
      });
      const json = await res.json();
      if (json.success) {
        setShowAdd(false);
        setForm({ type: 'MULTIPLE_CHOICE', content: '', options: ['', '', '', ''], correctAnswer: '', points: 10, fileUrl: '' });
        fetchExam();
      }
    } catch (err) { console.error(err); }
    finally { setSaving(false); }
  };

  // ─── Bulk import (CSV) ───
  const downloadTemplate = () => {
    const rows = [
      'type,content,optionA,optionB,optionC,optionD,correct,points',
      'MULTIPLE_CHOICE,"2 + 2 = ?",3,4,5,6,4,10',
      'MULTIPLE_CHOICE,"O\'zbekiston poytaxti?",Samarqand,Toshkent,Buxoro,Xiva,B,10',
      'TRUE_FALSE,"Yer Quyosh atrofida aylanadi",,,,,Ha,5',
      'SHORT_ANSWER,"Suvning kimyoviy formulasi?",,,,,H2O,10',
    ];
    const csv = '﻿' + rows.join('\r\n'); // BOM so Excel reads UTF-8 correctly
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'savollar-shabloni.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const parseCSV = (text: string): string[][] => {
    const rows: string[][] = [];
    let cur: string[] = [];
    let field = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else field += c;
      } else if (c === '"') inQuotes = true;
      else if (c === ',') { cur.push(field); field = ''; }
      else if (c === '\n') { cur.push(field); rows.push(cur); cur = []; field = ''; }
      else if (c !== '\r') field += c;
    }
    if (field !== '' || cur.length) { cur.push(field); rows.push(cur); }
    return rows;
  };

  const normalizeType = (s: string): Question['type'] | '' => {
    const v = (s || '').trim().toUpperCase().replace(/[^A-Z_]/g, '');
    if (['MULTIPLE_CHOICE', 'MC', 'MULTIPLECHOICE'].includes(v)) return 'MULTIPLE_CHOICE';
    if (['TRUE_FALSE', 'TF', 'TRUEFALSE'].includes(v)) return 'TRUE_FALSE';
    if (['SHORT_ANSWER', 'SA', 'SHORTANSWER'].includes(v)) return 'SHORT_ANSWER';
    return '';
  };

  const parseBulk = (text: string) => {
    const all = parseCSV(text).filter(r => r.some(c => c.trim() !== ''));
    if (all.length === 0) { setBulkParsed([]); setBulkErrors([]); return; }
    // Skip header row if the first cell looks like a header
    const hasHeader = all[0][0]?.trim().toLowerCase() === 'type';
    const dataRows = hasHeader ? all.slice(1) : all;

    const parsed: typeof bulkParsed = [];
    const errors: string[] = [];

    dataRows.forEach((cols, idx) => {
      const rowNum = idx + (hasHeader ? 2 : 1);
      const get = (n: number) => (cols[n] ?? '').trim();
      const type = normalizeType(get(0) || 'MULTIPLE_CHOICE');
      const content = get(1);
      const correctRaw = get(6);
      const points = parseInt(get(7), 10) || 10;

      if (!type) { errors.push(`Qator ${rowNum}: noma'lum savol turi "${get(0)}"`); return; }
      if (!content) { errors.push(`Qator ${rowNum}: savol matni bo'sh`); return; }

      let options: string[] = [];
      let correctAnswer = '';

      if (type === 'MULTIPLE_CHOICE') {
        options = [get(2), get(3), get(4), get(5)].filter(o => o !== '');
        if (options.length < 2) { errors.push(`Qator ${rowNum}: kamida 2 ta variant kerak`); return; }
        if (/^[A-D]$/i.test(correctRaw)) {
          const i = correctRaw.toUpperCase().charCodeAt(0) - 65;
          if (i < options.length) correctAnswer = options[i];
        }
        if (!correctAnswer) {
          const match = options.find(o => o.toLowerCase() === correctRaw.toLowerCase());
          if (match) correctAnswer = match;
        }
        if (!correctAnswer) { errors.push(`Qator ${rowNum}: to'g'ri javob ("${correctRaw}") variantlarga mos kelmadi`); return; }
      } else if (type === 'TRUE_FALSE') {
        options = ['Ha', "Yo'q"];
        const c = correctRaw.toLowerCase();
        if (['ha', 'yes', 'true', '1', "to'g'ri", 'togri'].includes(c)) correctAnswer = 'Ha';
        else if (["yo'q", 'yoq', 'no', 'false', '0', 'xato', "noto'g'ri"].includes(c)) correctAnswer = "Yo'q";
        else { errors.push(`Qator ${rowNum}: "Ha" yoki "Yo'q" kiriting`); return; }
      } else {
        correctAnswer = correctRaw; // SHORT_ANSWER: optional reference answer
      }

      parsed.push({ type, content, options, correctAnswer, points });
    });

    setBulkParsed(parsed);
    setBulkErrors(errors);
  };

  const handleBulkFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setBulkText(text);
    parseBulk(text);
  };

  const importBulk = async () => {
    if (bulkParsed.length === 0) return;
    setImporting(true);
    try {
      const res = await fetch(`/api/exams/${examId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addQuestions: bulkParsed }),
      });
      const json = await res.json();
      if (json.success) {
        setShowBulk(false);
        setBulkText('');
        setBulkParsed([]);
        setBulkErrors([]);
        fetchExam();
      } else {
        alert(json.error || 'Import amalga oshmadi');
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Import xatosi');
    } finally {
      setImporting(false);
    }
  };

  // Import a test from a Word/PDF/image document via AI extraction.
  const handleDocImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    setBulkParsed([]);
    setBulkErrors([]);
    setBulkText('');
    try {
      const uploaded = await uploadFile(file);
      const res = await fetch(`/api/exams/${examId}/parse-document`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileUrl: uploaded.url, fileType: uploaded.fileType }),
      });
      const json = await res.json();
      if (json.success) {
        const qs = (json.data.questions || []) as typeof bulkParsed;
        setBulkParsed(qs);
        if (qs.length === 0) setBulkErrors(['Hujjatdan savol topilmadi. Boshqa fayl sinab ko\'ring.']);
      } else {
        setBulkErrors([json.error || 'Hujjatni tahlil qilib bo\'lmadi']);
      }
    } catch (err) {
      setBulkErrors([err instanceof Error ? err.message : 'Xatolik yuz berdi']);
    } finally {
      setParsing(false);
      e.target.value = '';
    }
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
      await fetch(`/api/exams/${examId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deleteQuestion: qId }),
      });
      fetchExam();
    } catch (err) { console.error(err); }
  };

  if (loading) return <div className="skeleton" style={{ height: '400px', borderRadius: 'var(--radius)' }} />;
  if (!exam) return null;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <button className="btn btn-ghost btn-sm" onClick={() => router.push('/dashboard/exams')} style={{ marginBottom: '8px' }}>
            ← Orqaga
          </button>
          <h1 style={{ fontSize: '22px', fontWeight: 700 }}>❓ {exam.title} — Savollar</h1>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>
            {exam.questions.length} ta savol · {exam.type === 'TEST' ? '✅ Test' : '✍️ Yozma'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button className="btn btn-secondary" onClick={() => { setShowBulk(true); setBulkText(''); setBulkParsed([]); setBulkErrors([]); }}>
            📤 Ko&apos;plab yuklash
          </button>
          <button className="btn btn-primary" onClick={() => setShowAdd(true)}>
            ➕ {t('exams.add.question', locale)}
          </button>
        </div>
      </div>

      {/* Add Question Modal */}
      {showAdd && (
        <div className="modal-overlay" onClick={() => setShowAdd(false)}>
          <div className="modal-content" style={{ padding: '28px', maxWidth: '600px' }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontWeight: 700, marginBottom: '20px' }}>➕ Savol qo&apos;shish</h2>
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
                  <label style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px', display: 'block' }}>Variantlar (to&apos;g&apos;ri javobni belgilang)</label>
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
                  <label style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px', display: 'block' }}>To&apos;g&apos;ri javob</label>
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

      {/* Bulk Import Modal */}
      {showBulk && (
        <div className="modal-overlay" onClick={() => setShowBulk(false)}>
          <div className="modal-content" style={{ padding: '28px', maxWidth: '640px' }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontWeight: 700, marginBottom: '6px' }}>📤 Savollarni ko&apos;plab yuklash</h2>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '16px' }}>
              Tayyor testni Word / PDF fayldan avtomatik yuklang, yoki CSV shablon orqali kiriting.
            </p>

            {/* AI document import */}
            <div style={{ border: '1px solid var(--border)', borderRadius: '10px', padding: '16px', marginBottom: '16px', background: 'var(--bg)' }}>
              <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '4px' }}>📄 Word / PDF testdan import qilish (AI)</div>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '10px' }}>
                Savollar, variantlar va to&apos;g&apos;ri javoblari yozilgan .docx, .pdf yoki rasm faylni tanlang — tizim ularni avtomatik ajratib oladi.
              </p>
              <label className="btn btn-primary btn-sm" style={{ cursor: parsing ? 'wait' : 'pointer', margin: 0, opacity: parsing ? 0.6 : 1 }}>
                {parsing ? '🤖 O\'qilmoqda...' : '📄 Word/PDF faylni tanlash'}
                <input type="file" accept=".pdf,.docx,.doc,image/*" style={{ display: 'none' }} onChange={handleDocImport} disabled={parsing} />
              </label>
              {parsing && (
                <span style={{ fontSize: '12px', color: 'var(--primary)', marginLeft: '10px' }}>
                  AI hujjatdan savollarni ajratmoqda, biroz kuting...
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: '16px 0', color: 'var(--text-muted)', fontSize: '12px' }}>
              <div style={{ flex: 1, height: '1px', background: 'var(--border)' }} /> yoki CSV orqali <div style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
              <button className="btn btn-secondary btn-sm" onClick={downloadTemplate}>📥 Shablonni yuklab olish (CSV)</button>
              <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', margin: 0 }}>
                📂 CSV faylni tanlash
                <input type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={handleBulkFile} />
              </label>
            </div>

            <div style={{
              fontSize: '12px', color: 'var(--text-muted)', background: 'var(--bg)',
              border: '1px solid var(--border)', borderRadius: '8px', padding: '10px 12px', marginBottom: '12px', lineHeight: 1.6,
            }}>
              <strong>Ustunlar:</strong> type, content, optionA, optionB, optionC, optionD, correct, points<br />
              <strong>type:</strong> MULTIPLE_CHOICE / TRUE_FALSE / SHORT_ANSWER · <strong>correct:</strong> variant harfi (A–D), matn, yoki Ha/Yo&apos;q
            </div>

            <textarea
              className="input"
              rows={6}
              placeholder="type,content,optionA,optionB,optionC,optionD,correct,points&#10;MULTIPLE_CHOICE,&quot;2+2=?&quot;,3,4,5,6,B,10"
              value={bulkText}
              onChange={e => { setBulkText(e.target.value); parseBulk(e.target.value); }}
              style={{ resize: 'vertical', fontFamily: 'monospace', fontSize: '12px' }}
            />

            {/* Preview */}
            {(bulkParsed.length > 0 || bulkErrors.length > 0) && (
              <div style={{ marginTop: '12px' }}>
                {bulkParsed.length > 0 && (
                  <>
                    <div style={{ fontSize: '13px', color: 'var(--success, #16a34a)', fontWeight: 600, marginBottom: '8px' }}>
                      ✅ {bulkParsed.length} ta savol tayyor
                      {' · '}Jami ball: {bulkParsed.reduce((s, q) => s + q.points, 0)}
                    </div>
                    <div style={{ maxHeight: '220px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: '8px', marginBottom: bulkErrors.length ? '8px' : 0 }}>
                      {bulkParsed.map((q, i) => (
                        <div key={i} style={{ padding: '8px 12px', borderBottom: i < bulkParsed.length - 1 ? '1px solid var(--border)' : 'none', fontSize: '12px' }}>
                          <div style={{ fontWeight: 500 }}>{i + 1}. {q.content}</div>
                          {q.options.length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' }}>
                              {q.options.map((o, j) => (
                                <span key={j} style={{
                                  padding: '1px 7px', borderRadius: '99px', fontSize: '11px',
                                  background: o === q.correctAnswer ? 'rgba(16,185,129,0.15)' : 'var(--bg)',
                                  color: o === q.correctAnswer ? '#16a34a' : 'var(--text-muted)',
                                  fontWeight: o === q.correctAnswer ? 600 : 400,
                                }}>
                                  {o === q.correctAnswer ? '✓ ' : ''}{o}
                                </span>
                              ))}
                            </div>
                          )}
                          {q.options.length === 0 && q.correctAnswer && (
                            <div style={{ color: 'var(--text-muted)', marginTop: '2px' }}>Javob: {q.correctAnswer}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                )}
                {bulkErrors.length > 0 && (
                  <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '8px', padding: '10px 12px', maxHeight: '140px', overflowY: 'auto' }}>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: '#ef4444', marginBottom: '4px' }}>⚠️ {bulkErrors.length} ta qatorda xatolik (o&apos;tkazib yuboriladi):</div>
                    {bulkErrors.map((er, i) => (
                      <div key={i} style={{ fontSize: '12px', color: '#ef4444' }}>{er}</div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button className="btn btn-secondary" onClick={() => setShowBulk(false)}>{t('common.cancel', locale)}</button>
              <button className="btn btn-primary" onClick={importBulk} disabled={importing || bulkParsed.length === 0}>
                {importing ? '⏳ Yuklanmoqda...' : `📥 ${bulkParsed.length} ta savolni import qilish`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Questions List */}
      {exam.questions.length === 0 ? (
        <div className="card" style={{ padding: '60px', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>❓</div>
          <p style={{ color: 'var(--text-muted)' }}>Hali savollar qo&apos;shilmagan</p>
          <button className="btn btn-primary" style={{ marginTop: '16px' }} onClick={() => setShowAdd(true)}>
            ➕ Birinchi savolni qo&apos;shish
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {exam.questions.sort((a, b) => a.order - b.order).map((q, i) => (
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

      {exam.questions.length > 0 && (
        <div className="card" style={{ padding: '16px', marginTop: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '14px', fontWeight: 600 }}>
            Jami ball: {exam.questions.reduce((s, q) => s + q.points, 0)}
          </span>
          <button className="btn btn-primary" onClick={() => setShowAdd(true)}>
            ➕ {t('exams.add.question', locale)}
          </button>
        </div>
      )}
    </div>
  );
}
