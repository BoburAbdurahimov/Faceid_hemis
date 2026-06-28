'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAppStore } from '@/store/app-store';
import { useAuthStore } from '@/store/auth-store';
import { formatDate } from '@/lib/format-date';

interface Topic {
  id: string;
  title: string;
  description: string | null;
  order: number;
  _count: { materials: number; exercises: number; exams: number; independentWorks: number };
}

interface SubjectInfo {
  id: string;
  name: string;
  color: string;
}

export default function SubjectTopicsPage() {
  const params = useParams();
  const router = useRouter();
  const { locale } = useAppStore();
  const { user } = useAuthStore();
  const subjectId = params.id as string;
  const [loading, setLoading] = useState(true);
  const [subject, setSubject] = useState<SubjectInfo | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [groups, setGroups] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedGroup, setSelectedGroup] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const isTeacher = user?.role === 'TEACHER';

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    fetch('/api/subjects').then(r => r.json()).then(d => {
      if (d.success) {
        const s = (d.data || []).find((x: SubjectInfo) => x.id === subjectId);
        if (s) setSubject(s);
      }
    });
    fetch('/api/groups').then(r => r.json()).then(d => {
      if (d.success && d.data?.length > 0) {
        setGroups(d.data);
        setSelectedGroup(d.data[0].id);
      }
    });
  }, [subjectId]);

  useEffect(() => {
    if (selectedGroup) fetchTopics();
  }, [selectedGroup]);

  const fetchTopics = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/topics?subjectId=${subjectId}&groupId=${selectedGroup}`);
      const json = await res.json();
      if (json.success) setTopics(json.data || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const createTopic = async () => {
    if (!newTitle.trim()) return;
    try {
      const res = await fetch('/api/topics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subjectId, groupId: selectedGroup, title: newTitle, description: newDesc || null }),
      });
      const json = await res.json();
      if (json.success) {
        setShowCreate(false);
        setNewTitle('');
        setNewDesc('');
        fetchTopics();
        showToast('success', 'Mavzu yaratildi');
      }
    } catch (e) { console.error(e); }
  };

  const deleteTopic = async (id: string) => {
    if (!confirm('Bu mavzuni o\'chirishni tasdiqlaysizmi?')) return;
    try {
      await fetch(`/api/topics/${id}`, { method: 'DELETE' });
      fetchTopics();
    } catch (e) { console.error(e); }
  };

  return (
    <div>
      <button className="btn btn-ghost btn-sm" onClick={() => router.back()} style={{ marginBottom: '12px' }}>
        ← Ortga
      </button>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: `${subject?.color || '#6366f1'}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px' }}>📚</div>
          <div>
            <h1 style={{ fontSize: '24px', fontWeight: 700 }}>{subject?.name || '...'}</h1>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Mavzular va dars rejasi</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {groups.length > 1 && (
            <select className="input" value={selectedGroup} onChange={e => setSelectedGroup(e.target.value)} style={{ width: '180px' }}>
              {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          )}
          {isTeacher && (
            <button className="btn btn-primary" onClick={() => setShowCreate(true)}>➕ Mavzu qo&apos;shish</button>
          )}
        </div>
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal-content" style={{ padding: '28px' }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontWeight: 700, marginBottom: '20px' }}>➕ Yangi mavzu</h2>
            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>Mavzu nomi *</label>
              <input className="input" value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="Masalan: 1-Mavzu: Kirish" />
            </div>
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>Tavsif</label>
              <textarea className="input" value={newDesc} onChange={e => setNewDesc(e.target.value)} rows={3} style={{ resize: 'vertical' }} placeholder="Mavzu haqida qisqa tavsif" />
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setShowCreate(false)}>Bekor qilish</button>
              <button className="btn btn-primary" onClick={createTopic}>Saqlash</button>
            </div>
          </div>
        </div>
      )}

      {/* Topics List */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {[1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: '100px', borderRadius: 'var(--radius)' }} />)}
        </div>
      ) : topics.length === 0 ? (
        <div className="card" style={{ padding: '60px', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>📚</div>
          <p style={{ color: 'var(--text-muted)', fontSize: '16px' }}>Hali mavzular qo&apos;shilmagan</p>
          {isTeacher && <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginTop: '8px' }}>&quot;➕ Mavzu qo&apos;shish&quot; tugmasini bosing</p>}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {topics.map((topic, idx) => (
            <div key={topic.id} className="card" style={{ padding: '20px', cursor: 'pointer', transition: 'all 0.15s' }}
              onClick={() => router.push(`/dashboard/subjects/${subjectId}/topics/${topic.id}`)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
                <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start', flex: 1 }}>
                  <div style={{
                    width: '40px', height: '40px', borderRadius: '10px',
                    background: `${subject?.color || '#6366f1'}15`,
                    color: subject?.color || '#6366f1',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontWeight: 700, fontSize: '16px', flexShrink: 0,
                  }}>
                    {idx + 1}
                  </div>
                  <div>
                    <h3 style={{ fontWeight: 600, fontSize: '16px', marginBottom: '4px' }}>{topic.title}</h3>
                    {topic.description && <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '8px' }}>{topic.description}</p>}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <span className="badge" style={{ fontSize: '11px', background: 'rgba(99,102,241,0.1)', color: '#6366f1' }}>
                        📄 {topic._count.materials} resurs
                      </span>
                      <span className="badge" style={{ fontSize: '11px', background: 'rgba(34,197,94,0.1)', color: '#22c55e' }}>
                        ✏️ {topic._count.exercises} topshiriq
                      </span>
                      <span className="badge" style={{ fontSize: '11px', background: 'rgba(245,158,11,0.1)', color: '#f59e0b' }}>
                        📝 {topic._count.exams} nazorat
                      </span>
                      {topic._count.independentWorks > 0 && (
                        <span className="badge" style={{ fontSize: '11px', background: 'rgba(139,92,246,0.1)', color: '#8b5cf6' }}>
                          📖 {topic._count.independentWorks} mustaqil
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {isTeacher && (
                  <button className="btn btn-ghost btn-sm" onClick={e => { e.stopPropagation(); deleteTopic(topic.id); }} title="O'chirish">🗑️</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {toast && <div className={`toast toast-${toast.type}`}>{toast.message}</div>}
    </div>
  );
}
