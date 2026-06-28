'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAppStore } from '@/store/app-store';
import { useAuthStore } from '@/store/auth-store';
import { formatDate } from '@/lib/format-date';

interface TopicData {
  id: string;
  title: string;
  description: string | null;
  subject: { id: string; name: string; color: string };
  group: { id: string; name: string };
  materials: Array<{ id: string; title: string; fileName: string; fileUrl: string; fileType: string; fileSize: number; order: number }>;
  exercises: Array<{ id: string; title: string; type: string; totalPoints: number; order: number; prerequisiteId: string | null; dueDate: string | null; _count: { questions: number; submissions: number } }>;
  exams: Array<{ id: string; title: string; type: string; totalPoints: number; startTime: string; endTime: string; duration: number; requireAllExercises: boolean; _count: { questions: number; submissions: number } }>;
  independentWorks: Array<{ id: string; title: string; dueDate: string; totalPoints: number; _count: { submissions: number } }>;
  resourceProgress: Record<string, boolean>;
  exerciseProgress: Record<string, string>;
}

export default function TopicDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { locale } = useAppStore();
  const { user } = useAuthStore();
  const topicId = params.topicId as string;
  const subjectId = params.id as string;
  const isTeacher = user?.role === 'TEACHER';
  const isStudent = user?.role === 'STUDENT';

  const [loading, setLoading] = useState(true);
  const [topic, setTopic] = useState<TopicData | null>(null);
  const [activeTab, setActiveTab] = useState<'resources' | 'exercises' | 'exams' | 'independent'>('resources');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => { fetchTopic(); }, [topicId]);

  const fetchTopic = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/topics/${topicId}`);
      const json = await res.json();
      if (json.success) setTopic(json.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const markResourceComplete = async (materialId: string) => {
    try {
      const res = await fetch(`/api/resources/${materialId}/complete`, { method: 'POST' });
      const json = await res.json();
      if (json.success) {
        showToast('success', 'Resurs o\'zlashtirildi ✓');
        fetchTopic();
      }
    } catch (e) { console.error(e); }
  };

  if (loading || !topic) {
    return (
      <div>
        <div className="skeleton" style={{ height: '80px', borderRadius: 'var(--radius)', marginBottom: '16px' }} />
        <div className="skeleton" style={{ height: '300px', borderRadius: 'var(--radius)' }} />
      </div>
    );
  }

  const totalResources = topic.materials.length;
  const completedResources = Object.values(topic.resourceProgress).filter(Boolean).length;
  const allResourcesDone = totalResources === 0 || completedResources >= totalResources;

  // Check sequential exercise unlock
  const isExerciseUnlocked = (ex: TopicData['exercises'][0], idx: number) => {
    if (isTeacher) return true;
    if (idx === 0) return allResourcesDone;
    const prevEx = topic.exercises[idx - 1];
    const prevStatus = topic.exerciseProgress[prevEx.id];
    return prevStatus === 'GRADED';
  };

  const allExercisesDone = topic.exercises.length === 0 || topic.exercises.every(ex => topic.exerciseProgress[ex.id] === 'GRADED');

  const tabs = [
    { key: 'resources' as const, label: `📄 Ma'ruza (${totalResources})`, color: '#6366f1' },
    { key: 'exercises' as const, label: `🔧 Amaliy (${topic.exercises.length})`, color: '#22c55e' },
    { key: 'exams' as const, label: `📝 Nazorat (${topic.exams.length})`, color: '#f59e0b' },
    { key: 'independent' as const, label: `📖 Mustaqil Ta'lim (${topic.independentWorks.length})`, color: '#8b5cf6' },
  ];

  return (
    <div>
      <button className="btn btn-ghost btn-sm" onClick={() => router.push(`/dashboard/subjects/${subjectId}`)} style={{ marginBottom: '12px' }}>
        ← Mavzular ro&apos;yxatiga
      </button>

      {/* Header */}
      <div className="card" style={{ padding: '20px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: `${topic.subject.color}15`, color: topic.subject.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '18px' }}>📚</div>
          <div>
            <h1 style={{ fontSize: '20px', fontWeight: 700 }}>{topic.title}</h1>
            <div style={{ display: 'flex', gap: '8px', fontSize: '12px', color: 'var(--text-muted)' }}>
              <span className="badge badge-primary" style={{ fontSize: '11px' }}>{topic.subject.name}</span>
              <span>{topic.group.name}</span>
            </div>
          </div>
        </div>
        {isStudent && totalResources > 0 && (
          <div style={{ marginTop: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
              <span>Resurslar o&apos;zlashtirilishi</span>
              <span>{completedResources}/{totalResources}</span>
            </div>
            <div style={{ height: '6px', borderRadius: '3px', background: 'var(--border)', overflow: 'hidden' }}>
              <div style={{ height: '100%', borderRadius: '3px', background: allResourcesDone ? '#22c55e' : topic.subject.color, width: `${totalResources > 0 ? (completedResources / totalResources) * 100 : 0}%`, transition: 'width 0.3s ease' }} />
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '6px', marginBottom: '20px', flexWrap: 'wrap' }}>
        {tabs.map(tab => (
          <button key={tab.key} onClick={() => setActiveTab(tab.key)} style={{
            padding: '7px 14px', borderRadius: '99px', border: `1px solid ${activeTab === tab.key ? tab.color : 'var(--border)'}`,
            background: activeTab === tab.key ? `${tab.color}12` : 'transparent', color: activeTab === tab.key ? tab.color : 'var(--text-muted)',
            cursor: 'pointer', fontSize: '12px', fontWeight: activeTab === tab.key ? 600 : 400, transition: 'all 0.2s',
          }}>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Resources Tab */}
      {activeTab === 'resources' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {topic.materials.length === 0 ? (
            <div className="card" style={{ padding: '48px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: '36px', marginBottom: '8px' }}>📄</div>
              <p>Resurslar hali qo&apos;shilmagan</p>
            </div>
          ) : topic.materials.map(mat => {
            const done = topic.resourceProgress[mat.id] || false;
            return (
              <div key={mat.id} className="card" style={{ padding: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                  <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: done ? 'rgba(34,197,94,0.1)' : 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px', flexShrink: 0 }}>
                    {done ? '✅' : '📄'}
                  </div>
                  <div>
                    <a href={mat.fileUrl} target="_blank" rel="noreferrer" style={{ fontWeight: 500, fontSize: '14px', textDecoration: 'none', color: 'var(--text)' }}>{mat.title}</a>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{mat.fileName} · {(mat.fileSize / 1024).toFixed(0)} KB</div>
                  </div>
                </div>
                {isStudent && !done && (
                  <button className="btn btn-sm btn-primary" onClick={() => markResourceComplete(mat.id)} style={{ fontSize: '11px', flexShrink: 0 }}>
                    ✓ O&apos;zlashtirdim
                  </button>
                )}
                {done && <span style={{ fontSize: '11px', color: '#22c55e', fontWeight: 500 }}>O&apos;zlashtirilgan</span>}
              </div>
            );
          })}
        </div>
      )}

      {/* Exercises Tab */}
      {activeTab === 'exercises' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {!allResourcesDone && isStudent && (
            <div style={{ padding: '14px 18px', borderRadius: 'var(--radius)', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)', color: '#d97706', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              🔒 Avval barcha resurslarni o&apos;zlashtiring — topshiriqlarga kirish uchun
            </div>
          )}
          {topic.exercises.length === 0 ? (
            <div className="card" style={{ padding: '48px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: '36px', marginBottom: '8px' }}>✏️</div>
              <p>Topshiriqlar hali qo&apos;shilmagan</p>
            </div>
          ) : topic.exercises.map((ex, idx) => {
            const unlocked = isExerciseUnlocked(ex, idx);
            const status = topic.exerciseProgress[ex.id];
            return (
              <div key={ex.id} className="card" style={{
                padding: '16px', opacity: unlocked ? 1 : 0.5,
                cursor: unlocked ? 'pointer' : 'not-allowed',
              }} onClick={() => unlocked && router.push(`/dashboard/exercises/${ex.id}`)}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                    <div style={{
                      width: '36px', height: '36px', borderRadius: '8px',
                      background: status === 'GRADED' ? 'rgba(34,197,94,0.1)' : !unlocked ? 'var(--bg)' : 'rgba(99,102,241,0.1)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px', flexShrink: 0,
                    }}>
                      {!unlocked ? '🔒' : status === 'GRADED' ? '✅' : status === 'SUBMITTED' ? '⏳' : `${idx + 1}`}
                    </div>
                    <div>
                      <div style={{ fontWeight: 500, fontSize: '14px' }}>{ex.title}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {ex._count.questions} savol · {ex.totalPoints} ball
                        {ex.dueDate && <span> · Muddat: {formatDate(ex.dueDate, 'dd.MM.yyyy', locale)}</span>}
                      </div>
                    </div>
                  </div>
                  {status && (
                    <span className={`badge ${status === 'GRADED' ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: '11px' }}>
                      {status === 'GRADED' ? '✅ Baholangan' : '⏳ Topshirilgan'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Exams Tab */}
      {activeTab === 'exams' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {!allExercisesDone && isStudent && (
            <div style={{ padding: '14px 18px', borderRadius: 'var(--radius)', background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.2)', color: '#ef4444', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              🔒 Barcha topshiriqlarni bajaring — nazoratga kirish uchun
            </div>
          )}
          {topic.exams.length === 0 ? (
            <div className="card" style={{ padding: '48px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: '36px', marginBottom: '8px' }}>📝</div>
              <p>Nazoratlar hali qo&apos;shilmagan</p>
            </div>
          ) : topic.exams.map(exam => {
            const locked = exam.requireAllExercises && !allExercisesDone && isStudent;
            return (
              <div key={exam.id} className="card" style={{
                padding: '16px', opacity: locked ? 0.5 : 1,
                cursor: locked ? 'not-allowed' : 'pointer',
              }} onClick={() => !locked && router.push(`/dashboard/exams/${exam.id}`)}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                    <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: locked ? 'var(--bg)' : 'rgba(245,158,11,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px', flexShrink: 0 }}>
                      {locked ? '🔒' : '📝'}
                    </div>
                    <div>
                      <div style={{ fontWeight: 500, fontSize: '14px' }}>{exam.title}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {exam.type === 'TEST' ? 'Test' : 'Yozma'} · {exam.totalPoints} ball · {exam.duration} daqiqa
                        · {formatDate(exam.startTime, 'dd.MM.yyyy HH:mm', locale)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Independent Tab */}
      {activeTab === 'independent' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {!allResourcesDone && isStudent && (
            <div style={{ padding: '14px 18px', borderRadius: 'var(--radius)', background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.2)', color: '#8b5cf6', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              🔒 Avval barcha resurslarni o&apos;zlashtiring — mustaqil ishga kirish uchun
            </div>
          )}
          {topic.independentWorks.length === 0 ? (
            <div className="card" style={{ padding: '48px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: '36px', marginBottom: '8px' }}>📖</div>
              <p>Mustaqil ishlar hali qo&apos;shilmagan</p>
            </div>
          ) : topic.independentWorks.map(work => (
            <div key={work.id} className="card" style={{
              padding: '16px', cursor: (!allResourcesDone && isStudent) ? 'not-allowed' : 'pointer',
              opacity: (!allResourcesDone && isStudent) ? 0.5 : 1,
            }} onClick={() => (allResourcesDone || isTeacher) && router.push(`/dashboard/independent/${work.id}`)}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                  <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: 'rgba(139,92,246,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px', flexShrink: 0 }}>📖</div>
                  <div>
                    <div style={{ fontWeight: 500, fontSize: '14px' }}>{work.title}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      {work.totalPoints} ball · Muddat: {formatDate(work.dueDate, 'dd.MM.yyyy', locale)}
                      {isTeacher && <span> · {work._count.submissions} topshiriq</span>}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {toast && <div className={`toast toast-${toast.type}`}>{toast.message}</div>}
    </div>
  );
}
