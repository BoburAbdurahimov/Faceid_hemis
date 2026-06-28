'use client';

import { useEffect } from 'react';
import { useAppStore } from '@/store/app-store';
import { useNotificationStore } from '@/store/notification-store';
import { t } from '@/lib/i18n';
import { formatDate } from '@/lib/format-date';

export default function NotificationsPage() {
  const { locale } = useAppStore();
  const { notifications, isLoading, fetchNotifications, markAsRead, markAllAsRead } = useNotificationStore();

  useEffect(() => { fetchNotifications(); }, [fetchNotifications]);

  const getIcon = (type: string) => {
    const icons: Record<string, string> = { NEW_EXAM: '📝', NEW_MATERIAL: '📚', DEADLINE: '⏰', GRADE: '📊', GENERAL: '🔔' };
    return icons[type] || '🔔';
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 700 }}>🔔 {t('notifications.title', locale)}</h1>
        {notifications.some(n => !n.isRead) && (
          <button className="btn btn-secondary btn-sm" onClick={markAllAsRead}>✅ {t('notifications.mark.all.read', locale)}</button>
        )}
      </div>
      {isLoading ? (
        <div>{[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: '80px', borderRadius: 'var(--radius-sm)', marginBottom: '8px' }} />)}</div>
      ) : notifications.length === 0 ? (
        <div className="card" style={{ padding: '60px', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>🔔</div>
          <p style={{ color: 'var(--text-muted)' }}>{t('notifications.no.notifications', locale)}</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {notifications.map((notif) => (
            <div key={notif.id} className="card" style={{
              padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '14px',
              cursor: !notif.isRead ? 'pointer' : 'default', opacity: notif.isRead ? 0.7 : 1,
              borderLeft: !notif.isRead ? '3px solid var(--primary)' : '3px solid transparent',
            }} onClick={() => !notif.isRead && markAsRead(notif.id)}>
              <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', flexShrink: 0 }}>
                {getIcon(notif.type)}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: '14px', marginBottom: '2px' }}>{notif.title}</div>
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{notif.content}</div>
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                {formatDate(notif.createdAt, 'dd.MM.yyyy', locale)} • {formatDate(notif.createdAt, 'HH:mm', locale)}
              </div>
              {!notif.isRead && <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--primary)', flexShrink: 0 }} />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
