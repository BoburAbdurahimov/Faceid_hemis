'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAppStore } from '@/store/app-store';
import { formatDate } from '@/lib/format-date';

interface StudentInfo {
  id: string;
  name: string;
  email: string | null;
  studentId: string | null;
  stars: number;
  streak: number;
  group: { id: string; name: string } | null;
  createdAt: string;
}

interface Stats {
  totalExamSubmissions: number;
  gradedExams: number;
  avgExamScore: number;
  totalExerciseSubmissions: number;
  gradedExercises: number;
  avgExerciseScore: number;
}

interface ExamSub {
  id: string;
  examTitle: string;
  examType: string;
  subjectName: string;
  subjectColor: string;
  groupName: string;
  score: number | null;
  totalPoints: number;
  status: string;
  flagged: boolean;
  createdAt: string;
  gradedAt: string | null;
}

interface ExerciseSub {
  id: string;
  exerciseTitle: string;
  exerciseType: string;
  subjectName: string;
  subjectColor: string;
  groupName: string;
  grade: number | null;
  totalPoints: number;
  status: string;
  content: string | null;
  fileUrl: string | null;
  createdAt: string;
}

export default function StudentProgressPage() {
  const params = useParams();
  const router = useRouter();
  const { locale } = useAppStore();
  const studentId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState<StudentInfo | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [examSubs, setExamSubs] = useState<ExamSub[]>([]);
  const [exerciseSubs, setExerciseSubs] = useState<ExerciseSub[]>([]);
  const [activeTab, setActiveTab] = useState<'exams' | 'exercises'>('exams');

  useEffect(() => {
    const fetchProgress = async () => {
      try {
        const res = await fetch(`/api/teacher/students/${studentId}/progress`);
        const json = await res.json();
        if (json.success) {
          setStudent(json.data.student);
          setStats(json.data.stats);
          setExamSubs(json.data.examSubmissions);
          setExerciseSubs(json.data.exerciseSubmissions);
        } else {
          router.push('/dashboard/students');
        }
      } catch {
        router.push('/dashboard/students');
      } finally {
        setLoading(false);
      }
    };
    fetchProgress();
  }, [studentId, router]);

  const getStatusBadge = (status: string) => {
    const s = status.toUpperCase();
    if (s === 'GRADED') return { class: 'badge-success', label: '✅ Baholangan' };
    if (s === 'SUBMITTED') return { class: 'badge-warning', label: '⏳ Topshirilgan' };
    if (s === 'IN_PROGRESS') return { class: 'badge-primary', label: '🔄 Jarayonda' };
    return { class: '', label: status };
  };

  if (loading) {
    return (
      <div>
        <div className="skeleton" style={{ height: '180px', borderRadius: 'var(--radius)', marginBottom: '20px' }} />
        <div className="skeleton" style={{ height: '80px', borderRadius: 'var(--radius)', marginBottom: '20px' }} />
        <div className="skeleton" style={{ height: '300px', borderRadius: 'var(--radius)' }} />
      </div>
    );
  }

  if (!student || !stats) return null;

  return (
    <div>
      {/* Back button + Header */}
      <button className="btn btn-ghost btn-sm" onClick={() => router.push('/dashboard/students')} style={{ marginBottom: '12px' }}>
        ← Talabalar ro&apos;yxatiga qaytish
      </button>

      {/* Student Profile Card */}
      <div className="card" style={{ padding: '24px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
          <div style={{
            width: '64px', height: '64px', borderRadius: '50%',
            background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
            color: 'white',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '24px', fontWeight: 700, flexShrink: 0,
          }}>
            {student.name.charAt(0).toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: '200px' }}>
            <h1 style={{ fontSize: '22px', fontWeight: 700, marginBottom: '4px' }}>{student.name}</h1>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '13px', color: 'var(--text-muted)' }}>
              {student.email && <span>📧 {student.email}</span>}
              {student.studentId && <span>🆔 {student.studentId}</span>}
              {student.group && <span className="badge badge-primary" style={{ fontSize: '11px' }}>📚 {student.group.name}</span>}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '16px', flexShrink: 0 }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text)' }}>⭐ {student.stars}</div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Yulduzlar</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text)' }}>🔥 {student.streak}</div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Streak</div>
            </div>
          </div>
        </div>
      </div>

      {/* Statistics Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', marginBottom: '24px' }}>
        {[
          { label: 'Imtihonlar', value: stats.totalExamSubmissions, icon: '📝', color: '#6366f1' },
          { label: 'Baholangan', value: stats.gradedExams, icon: '✅', color: '#22c55e' },
          { label: 'O\'rtacha ball', value: stats.avgExamScore, icon: '📊', color: '#f59e0b' },
          { label: 'Mashqlar', value: stats.totalExerciseSubmissions, icon: '📋', color: '#8b5cf6' },
          { label: 'Baholangan', value: stats.gradedExercises, icon: '✅', color: '#14b8a6' },
          { label: 'O\'rtacha ball', value: stats.avgExerciseScore, icon: '📈', color: '#f97316' },
        ].map((stat, i) => (
          <div key={i} className="card" style={{ padding: '16px', textAlign: 'center' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px' }}>{stat.icon} {stat.label}</div>
            <div style={{ fontSize: '24px', fontWeight: 700, color: stat.color }}>{stat.value}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
        <button
          onClick={() => setActiveTab('exams')}
          className={`btn ${activeTab === 'exams' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ fontSize: '13px' }}
        >
          📝 Imtihon natijalari ({examSubs.length})
        </button>
        <button
          onClick={() => setActiveTab('exercises')}
          className={`btn ${activeTab === 'exercises' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ fontSize: '13px' }}
        >
          📋 Mashq topshiriqlari ({exerciseSubs.length})
        </button>
      </div>

      {/* Exam Submissions */}
      {activeTab === 'exams' && (
        <>
          {examSubs.length === 0 ? (
            <div className="card" style={{ padding: '48px', textAlign: 'center' }}>
              <div style={{ fontSize: '40px', marginBottom: '12px' }}>📝</div>
              <p style={{ color: 'var(--text-muted)' }}>Hali imtihon topshirilmagan</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {examSubs.map(sub => {
                const status = getStatusBadge(sub.status);
                const percentage = sub.score !== null && sub.totalPoints > 0
                  ? Math.round((sub.score / sub.totalPoints) * 100)
                  : null;
                return (
                  <div key={sub.id} className="card" style={{ padding: '18px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                      <div style={{ flex: 1, minWidth: '200px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                          <h3 style={{ fontWeight: 600, fontSize: '15px' }}>{sub.examTitle}</h3>
                          {sub.flagged && <span className="badge badge-error" style={{ fontSize: '10px' }}>🚩 Shubhali</span>}
                        </div>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <span className="badge" style={{ fontSize: '11px', background: `${sub.subjectColor}15`, color: sub.subjectColor }}>
                            {sub.subjectName}
                          </span>
                          <span className="badge" style={{ fontSize: '11px', background: 'var(--bg)', color: 'var(--text-muted)' }}>
                            {sub.examType === 'TEST' ? '✅ Test' : '✍️ Yozma'}
                          </span>
                          <span className={`badge ${status.class}`} style={{ fontSize: '11px' }}>
                            {status.label}
                          </span>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        {sub.score !== null ? (
                          <div>
                            <div style={{
                              fontSize: '22px', fontWeight: 700,
                              color: percentage !== null && percentage >= 60 ? '#22c55e' : '#ef4444',
                            }}>
                              {sub.score}/{sub.totalPoints}
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                              {percentage}%
                            </div>
                          </div>
                        ) : (
                          <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Baholanmagan</div>
                        )}
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                          {formatDate(sub.createdAt, 'dd.MM.yyyy HH:mm', locale)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Exercise Submissions */}
      {activeTab === 'exercises' && (
        <>
          {exerciseSubs.length === 0 ? (
            <div className="card" style={{ padding: '48px', textAlign: 'center' }}>
              <div style={{ fontSize: '40px', marginBottom: '12px' }}>📋</div>
              <p style={{ color: 'var(--text-muted)' }}>Hali mashq topshirilmagan</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {exerciseSubs.map(sub => {
                const status = getStatusBadge(sub.status);
                const percentage = sub.grade !== null && sub.totalPoints > 0
                  ? Math.round((sub.grade / sub.totalPoints) * 100)
                  : null;
                return (
                  <div key={sub.id} className="card" style={{ padding: '18px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                      <div style={{ flex: 1, minWidth: '200px' }}>
                        <h3 style={{ fontWeight: 600, fontSize: '15px', marginBottom: '6px' }}>{sub.exerciseTitle}</h3>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <span className="badge" style={{ fontSize: '11px', background: `${sub.subjectColor}15`, color: sub.subjectColor }}>
                            {sub.subjectName}
                          </span>
                          <span className="badge" style={{ fontSize: '11px', background: 'var(--bg)', color: 'var(--text-muted)' }}>
                            {sub.exerciseType}
                          </span>
                          <span className={`badge ${status.class}`} style={{ fontSize: '11px' }}>
                            {status.label}
                          </span>
                        </div>
                        {sub.content && (
                          <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '8px', fontStyle: 'italic' }}>
                            &quot;{sub.content}&quot;
                          </p>
                        )}
                        {sub.fileUrl && (
                          <a href={sub.fileUrl} target="_blank" rel="noreferrer" style={{ fontSize: '12px', color: 'var(--primary)', marginTop: '4px', display: 'inline-block' }}>
                            📎 Biriktirilgan fayl
                          </a>
                        )}
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        {sub.grade !== null ? (
                          <div>
                            <div style={{
                              fontSize: '22px', fontWeight: 700,
                              color: percentage !== null && percentage >= 60 ? '#22c55e' : '#ef4444',
                            }}>
                              {sub.grade}/{sub.totalPoints}
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                              {percentage}%
                            </div>
                          </div>
                        ) : (
                          <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Baholanmagan</div>
                        )}
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                          {formatDate(sub.createdAt, 'dd.MM.yyyy HH:mm', locale)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
