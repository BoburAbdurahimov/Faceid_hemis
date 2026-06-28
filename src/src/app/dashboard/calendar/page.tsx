'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/auth-store';
import { t } from '@/lib/i18n';
import { useAppStore } from '@/store/app-store';
import { startOfWeek, endOfWeek, addDays, format, isSameDay } from 'date-fns';
import { uz } from 'date-fns/locale';

export default function CalendarPage() {
  const { user } = useAuthStore();
  const { locale } = useAppStore();
  const [loading, setLoading] = useState(true);
  const [classSchedules, setClassSchedules] = useState<any[]>([]);
  const [deadlines, setDeadlines] = useState<any[]>([]);

  const [currentDate, setCurrentDate] = useState(new Date());

  useEffect(() => {
    fetch('/api/calendar')
      .then(res => res.json())
      .then(json => {
        if (json.success) {
          setClassSchedules(json.data.classSchedules || []);
          setDeadlines(json.data.deadlines || []);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 6 }).map((_, i) => addDays(weekStart, i)); // Dushanba - Shanba

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 700 }}>📅 Taqvim</h1>
          <p style={{ color: 'var(--text-muted)' }}>Dars jadvali va topshiriq muddatlari</p>
        </div>
        
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button className="btn btn-ghost btn-sm" onClick={() => setCurrentDate(addDays(currentDate, -7))}>←</button>
          <span style={{ fontWeight: 600 }}>{format(weekStart, 'dd MMM', { locale: uz })} - {format(addDays(weekStart, 5), 'dd MMM yyyy', { locale: uz })}</span>
          <button className="btn btn-ghost btn-sm" onClick={() => setCurrentDate(addDays(currentDate, 7))}>→</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '16px', overflowX: 'auto', paddingBottom: '16px' }}>
        {weekDays.map((day, index) => {
          const dayOfWeek = index + 1; // 1 = Dushanba, 6 = Shanba
          
          const daySchedules = classSchedules.filter(s => s.dayOfWeek === dayOfWeek).sort((a, b) => a.startTime.localeCompare(b.startTime));
          const dayDeadlines = deadlines.filter(d => isSameDay(new Date(d.date), day));
          
          const isToday = isSameDay(day, new Date());

          return (
            <div key={index} style={{ minWidth: '160px', opacity: isToday ? 1 : 0.9 }}>
              <div style={{ 
                padding: '12px', 
                background: isToday ? 'var(--text)' : 'var(--bg-card)', 
                color: isToday ? 'var(--white)' : 'var(--text)',
                borderRadius: '8px', 
                marginBottom: '12px',
                textAlign: 'center',
                border: isToday ? 'none' : '1px solid var(--border)'
              }}>
                <div style={{ fontSize: '12px', textTransform: 'uppercase', fontWeight: 600 }}>{format(day, 'EEEE', { locale: uz })}</div>
                <div style={{ fontSize: '24px', fontWeight: 700 }}>{format(day, 'dd')}</div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {daySchedules.length === 0 && dayDeadlines.length === 0 && (
                  <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px', background: 'var(--bg-card)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                    Rejalar yo&apos;q
                  </div>
                )}

                {daySchedules.map(s => (
                  <div key={s.id} style={{ padding: '12px', background: `${s.subject.color}15`, borderLeft: `3px solid ${s.subject.color}`, borderRadius: '6px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 600, color: s.subject.color, marginBottom: '4px' }}>
                      {s.startTime} - {s.endTime}
                    </div>
                    <div style={{ fontSize: '14px', fontWeight: 600 }}>{s.subject.name}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>📍 {s.room}</div>
                    {user?.role === 'STUDENT' ? (
                       <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>👤 {s.teacher.user.name}</div>
                    ) : (
                       <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>👥 {s.group.name}</div>
                    )}
                  </div>
                ))}

                {dayDeadlines.map((d, i) => (
                  <div key={`deadline-${i}`} style={{ padding: '12px', background: `rgba(239, 68, 68, 0.1)`, borderLeft: `3px solid #ef4444`, borderRadius: '6px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 600, color: '#ef4444', marginBottom: '4px' }}>
                      ⚠️ MUDDAT
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: 600 }}>{d.title}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>⏰ {format(new Date(d.date), 'HH:mm')}gacha</div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
