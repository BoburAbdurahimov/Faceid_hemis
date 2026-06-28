'use client';

import { useAppStore } from '@/store/app-store';
import { t } from '@/lib/i18n';

export default function AnalyticsPage() {
  const { locale } = useAppStore();

  return (
    <div>
      <h1 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '24px' }}>📈 {t('nav.analytics', locale)}</h1>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
        <div className="card" style={{ padding: '24px' }}>
          <h3 style={{ fontWeight: 600, marginBottom: '16px' }}>📊 Topshiriqlar statistikasi</h3>
          <div style={{ height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
            Ma&apos;lumotlar yuklanmoqda...
          </div>
        </div>
        <div className="card" style={{ padding: '24px' }}>
          <h3 style={{ fontWeight: 600, marginBottom: '16px' }}>📈 O&apos;rtacha ball</h3>
          <div style={{ height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
            Ma&apos;lumotlar yuklanmoqda...
          </div>
        </div>
        <div className="card" style={{ padding: '24px' }}>
          <h3 style={{ fontWeight: 600, marginBottom: '16px' }}>👥 Faollik darajasi</h3>
          <div style={{ height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
            Ma&apos;lumotlar yuklanmoqda...
          </div>
        </div>
      </div>
    </div>
  );
}
