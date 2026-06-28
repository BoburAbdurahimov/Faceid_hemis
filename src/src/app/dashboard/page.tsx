'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/auth-store';
import { useAppStore } from '@/store/app-store';
import { t } from '@/lib/i18n';
import { formatDate } from '@/lib/format-date';

interface DashboardData {
  stats: { totalStudents?: number; totalGroups?: number; totalExams?: number; totalMaterials?: number; stars?: number; streak?: number; myRank?: number; mySubmissions?: number };
  upcomingExams: Array<{ id: string; title: string; startTime: string; duration: number; subject: { name: string } }>;
  recentActivity: Array<{ id: string; action: string; createdAt: string }>;
}

export default function DashboardPage() {
  const { user } = useAuthStore();
  const { locale } = useAppStore();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/dashboard')
      .then(r => r.json())
      .then(d => { if (d.success) setData(d.data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const isTeacher = user?.role === 'TEACHER';

  const teacherStats = [
    { label: t('dashboard.total.groups', locale),    value: data?.stats.totalGroups ?? '—',    delta: null },
    { label: t('dashboard.total.students', locale),  value: data?.stats.totalStudents ?? '—',  delta: null },
    { label: t('dashboard.total.exams', locale),     value: data?.stats.totalExams ?? '—',     delta: null },
    { label: t('dashboard.total.materials', locale), value: data?.stats.totalMaterials ?? '—', delta: null },
  ];

  const studentStats = [
    { label: t('dashboard.my.stars', locale),  value: `${data?.stats.stars ?? 0}`,    delta: null },
    { label: t('dashboard.my.rank', locale),   value: `#${data?.stats.myRank ?? '—'}`,  delta: null },
    { label: 'Ketma-ket kun',                  value: `${data?.stats.streak ?? 0}`,   delta: null },
    { label: t('dashboard.total.exams', locale), value: data?.stats.totalExams ?? '—', delta: null },
  ];

  const stats = isTeacher ? teacherStats : studentStats;

  return (
    <div>
      {/* Page header */}
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontFamily: "'DM Serif Display', serif", fontSize: '26px', fontWeight: 400, color: 'var(--text)', marginBottom: '4px' }}>
          {t('dashboard.welcome', locale)}, {user?.name?.split(' ')[0]}
        </h1>
        <p style={{ fontSize: '13px', color: 'var(--muted)' }}>
          {formatDate(new Date(), 'd MMMM, EEEE', locale)}
        </p>
      </div>

      {/* Stat cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        {stats.map((stat, i) => (
          <div key={i} className="card" style={{ padding: '20px' }}>
            <div style={{ fontSize: '11px', fontWeight: 500, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '10px' }}>
              {stat.label}
            </div>
            {loading ? (
              <div className="skeleton" style={{ height: '36px', width: '80px', borderRadius: '6px' }} />
            ) : (
              <div style={{ fontSize: '30px', fontWeight: 600, color: 'var(--text)', letterSpacing: '-1px', lineHeight: 1.1 }}>
                {stat.value}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Two column layout */}
      <div className="grid-responsive" style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '20px', alignItems: 'start' }}>

        {/* Upcoming Exams */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '18px 22px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text)' }}>
              {t('dashboard.upcoming.exams', locale)}
            </span>
            <a href="/dashboard/exams" style={{ fontSize: '12px', color: 'var(--muted)', textDecoration: 'none' }}>
              Barchasini ko&apos;rish →
            </a>
          </div>

          {loading ? (
            <div style={{ padding: '22px' }}>
              {[1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: '52px', borderRadius: '8px', marginBottom: '8px' }} />)}
            </div>
          ) : data?.upcomingExams?.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--muted)', fontSize: '13px' }}>
              Kelgusi imtihonlar yo&apos;q
            </div>
          ) : (
            <div>
              {data?.upcomingExams?.map((exam, i) => (
                <div key={exam.id} style={{
                  padding: '14px 22px',
                  borderBottom: i < (data?.upcomingExams?.length ?? 0) - 1 ? '1px solid var(--border)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px',
                  transition: 'background 0.15s',
                }}>
                  <div style={{
                    width: '36px', height: '36px', borderRadius: '8px',
                    background: 'var(--bg)', border: '1px solid var(--border)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '14px', flexShrink: 0,
                  }}>
                    ✎
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '13.5px', fontWeight: 500, color: 'var(--text)', marginBottom: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {exam.title}
                    </div>
                    <div style={{ fontSize: '11.5px', color: 'var(--muted)' }}>
                      {exam.subject.name} · {exam.duration} daqiqa
                    </div>
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--muted)', flexShrink: 0, textAlign: 'right' }}>
                    <div>{formatDate(exam.startTime, 'd MMM', locale)}</div>
                    <div>{formatDate(exam.startTime, 'HH:mm', locale)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

          {/* Quick actions */}
          <div className="card">
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text)', marginBottom: '14px' }}>
              Tezkor harakatlar
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {(isTeacher ? [
                { href: '/dashboard/exams', label: 'Imtihon yaratish', icon: '✎' },
                { href: '/dashboard/library', label: 'Material yuklash', icon: '↑' },
                { href: '/dashboard/groups', label: 'Guruh boshqaruvi', icon: '⊡' },
              ] : [
                { href: '/dashboard/exams', label: 'Imtihonlarni ko\'rish', icon: '✎' },
                { href: '/dashboard/library', label: 'Materiallar', icon: '≡' },
                { href: '/dashboard/ranking', label: 'Reyting', icon: '◉' },
              ]).map((action) => (
                <a key={action.href} href={action.href} style={{
                  display: 'flex', alignItems: 'center', gap: '10px',
                  padding: '10px 12px', borderRadius: '8px',
                  border: '1px solid var(--border)', background: 'var(--bg)',
                  fontSize: '13px', color: 'var(--text)', textDecoration: 'none',
                  transition: 'all 0.15s ease',
                }}>
                  <span style={{ color: 'var(--muted)', fontSize: '14px' }}>{action.icon}</span>
                  {action.label}
                </a>
              ))}
            </div>
          </div>

          {/* Student — streak card */}
          {!isTeacher && (
            <div className="card" style={{ textAlign: 'center', padding: '22px' }}>
              <div style={{ fontSize: '36px', marginBottom: '8px' }}>🔥</div>
              <div style={{ fontSize: '28px', fontWeight: 600, letterSpacing: '-1px', color: 'var(--text)' }}>
                {data?.stats.streak ?? 0}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '4px' }}>
                kun ketma-ket kirish
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
