'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/store/app-store';
import { useAuthStore } from '@/store/auth-store';
import { t } from '@/lib/i18n';

interface SubjectItem {
  id: string;
  name: string;
  code: string;
  color: string;
  icon: string | null;
  _count?: { topics?: number; materials?: number; exams?: number; exercises?: number };
}

export default function SubjectsPage() {
  const router = useRouter();
  const { locale } = useAppStore();
  const { user } = useAuthStore();
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/subjects')
      .then(r => r.json())
      .then(d => { if (d.success) setSubjects(d.data || []); })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div>
        <h1 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '24px' }}>◆ {t('nav.subjects', locale)}</h1>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
          {[1, 2, 3, 4].map(i => <div key={i} className="skeleton" style={{ height: '160px', borderRadius: 'var(--radius)' }} />)}
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '24px' }}>◆ {t('nav.subjects', locale)}</h1>

      {subjects.length === 0 ? (
        <div className="card" style={{ padding: '60px', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>📚</div>
          <p style={{ color: 'var(--text-muted)', fontSize: '16px' }}>Fanlar hali qo&apos;shilmagan</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
          {subjects.map(sub => (
            <div
              key={sub.id}
              className="card"
              style={{
                padding: '24px',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                borderLeft: `4px solid ${sub.color}`,
                position: 'relative',
                overflow: 'hidden',
              }}
              onClick={() => router.push(`/dashboard/subjects/${sub.id}`)}
              onMouseEnter={e => {
                (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-2px)';
                (e.currentTarget as HTMLDivElement).style.boxShadow = '0 8px 24px rgba(0,0,0,0.08)';
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLDivElement).style.transform = 'translateY(0)';
                (e.currentTarget as HTMLDivElement).style.boxShadow = '';
              }}
            >
              {/* Decorative circle */}
              <div style={{
                position: 'absolute', top: '-20px', right: '-20px',
                width: '80px', height: '80px', borderRadius: '50%',
                background: `${sub.color}08`,
              }} />

              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '16px' }}>
                <div style={{
                  width: '48px', height: '48px', borderRadius: '12px',
                  background: `${sub.color}15`, color: sub.color,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '22px', fontWeight: 700, flexShrink: 0,
                }}>
                  {sub.icon || '📚'}
                </div>
                <div>
                  <h3 style={{ fontWeight: 700, fontSize: '17px', marginBottom: '2px' }}>{sub.name}</h3>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Kod: {sub.code}</span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <span className="badge" style={{ fontSize: '11px', background: `${sub.color}10`, color: sub.color }}>
                  📄 Mavzular
                </span>
                <span className="badge" style={{ fontSize: '11px', background: 'var(--bg)', color: 'var(--text-muted)' }}>
                  ✏️ Topshiriqlar
                </span>
                <span className="badge" style={{ fontSize: '11px', background: 'var(--bg)', color: 'var(--text-muted)' }}>
                  📝 Nazoratlar
                </span>
              </div>

              <div style={{ marginTop: '14px', fontSize: '12px', color: sub.color, fontWeight: 500, display: 'flex', alignItems: 'center', gap: '4px' }}>
                Mavzularni ko&apos;rish →
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
