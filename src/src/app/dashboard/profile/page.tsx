'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/auth-store';
import { useAppStore } from '@/store/app-store';
import { formatDate } from '@/lib/format-date';
import { t } from '@/lib/i18n';

interface Submission {
  id: string;
  score: number;
  status: string;
  createdAt: string;
  exam: { title: string; totalPoints: number; type: string; subject: { name: string } };
}

export default function ProfilePage() {
  const { user } = useAuthStore();
  const { locale } = useAppStore();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/exams/submit?history=true')
      .then(r => r.json())
      .then(d => { if (d.success) setSubmissions(d.data || []); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (!user) return null;

  const isStudent = user.role === 'STUDENT';
  const stats = isStudent ? [
    { label: 'Yulduzlar', value: `⭐ ${user.studentProfile?.stars ?? 0}`, color: '#f59e0b' },
    { label: 'Ketma-ket kirish', value: `🔥 ${user.studentProfile?.streak ?? 0} kun`, color: '#ef4444' },
    { label: 'Topshiriqlar', value: `📝 ${submissions.length}`, color: '#6366f1' },
    { label: "O'rtacha ball", value: submissions.length
        ? `📊 ${Math.round(submissions.reduce((s, sb) => s + (sb.score / sb.exam.totalPoints) * 100, 0) / submissions.length)}%`
        : '📊 —', color: '#10b981' },
  ] : [];

  return (
    <div style={{ maxWidth: '800px' }}>
      <h1 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '24px' }}>👤 {t('profile.title', locale)}</h1>

      {/* Profile Card */}
      <div className="card" style={{ padding: '28px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '20px' }}>
          <div style={{
            width: '72px', height: '72px', borderRadius: '50%', flexShrink: 0,
            background: 'var(--text)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'white', fontWeight: 600, fontSize: '28px',
          }}>
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 style={{ fontWeight: 700, fontSize: '20px', marginBottom: '4px' }}>{user.name}</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
              {isStudent ? '🎓 Talaba' : '👨‍🏫 O\'qituvchi'}
              {user.studentProfile?.group && ` · ${user.studentProfile.group.name}`}
            </p>
            <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginTop: '2px' }}>
              {user.email || `@${user.username}`}
            </p>
          </div>
        </div>

        {/* Student Stats */}
        {isStudent && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px' }}>
            {stats.map((s, i) => (
              <div key={i} style={{ padding: '16px', borderRadius: 'var(--radius-sm)', background: 'var(--bg)', textAlign: 'center' }}>
                <div style={{ fontSize: '20px', fontWeight: 700, color: s.color }}>{s.value}</div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>{s.label}</div>
              </div>
            ))}
          </div>
        )}


      </div>

      {/* Submission History (Students) */}
      {isStudent && (
        <div className="card" style={{ padding: '24px' }}>
          <h3 style={{ fontWeight: 700, marginBottom: '16px' }}>📝 {t('common.my.submissions', locale)}</h3>
          {loading ? (
            <div>{[1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: '60px', borderRadius: 'var(--radius-sm)', marginBottom: '8px' }} />)}</div>
          ) : submissions.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: '32px', marginBottom: '8px' }}>📭</div>
              <p>Hali topshiriqlar yo&apos;q</p>
            </div>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Imtihon</th>
                    <th>Fan</th>
                    <th style={{ textAlign: 'center' }}>Ball</th>
                    <th style={{ textAlign: 'center' }}>Holat</th>
                    <th>Sana</th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.map(sub => {
                    const pct = Math.round((sub.score / sub.exam.totalPoints) * 100);
                    const passed = pct >= 60;
                    return (
                      <tr key={sub.id}>
                        <td style={{ fontWeight: 500 }}>{sub.exam.title}</td>
                        <td><span className="badge badge-primary" style={{ fontSize: '11px' }}>{sub.exam.subject.name}</span></td>
                        <td style={{ textAlign: 'center', fontWeight: 700 }}>
                          {sub.exam.type === 'TEST' ? `${sub.score}/${sub.exam.totalPoints}` : sub.status === 'GRADED' ? `${sub.score}/${sub.exam.totalPoints}` : '—'}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span className={`badge ${sub.exam.type === 'WRITING' && sub.status !== 'GRADED' ? 'badge-warning' : passed ? 'badge-success' : 'badge-error'}`} style={{ fontSize: '11px' }}>
                            {sub.exam.type === 'WRITING' && sub.status !== 'GRADED' ? '⏳ Tekshirilmoqda' : passed ? `✅ ${pct}%` : `❌ ${pct}%`}
                          </span>
                        </td>
                        <td style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          {formatDate(sub.createdAt, 'dd.MM.yyyy', locale)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Teacher info */}
      {!isStudent && user.teacherProfile && (
        <div className="card" style={{ padding: '24px' }}>
          <h3 style={{ fontWeight: 700, marginBottom: '12px' }}>📋 O&apos;qituvchi ma&apos;lumotlari</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>{user.teacherProfile.bio || 'Tavsif qo\'shilmagan'}</p>
        </div>
      )}
    </div>
  );
}
