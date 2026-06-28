'use client';

import { useEffect, useState } from 'react';
import { useAppStore } from '@/store/app-store';
import { useAuthStore } from '@/store/auth-store';
import { t } from '@/lib/i18n';

interface RankingEntry {
  position: number;
  name: string;
  username: string;
  stars: number;
  streak: number;
  avatar?: string;
}

export default function RankingPage() {
  const { locale } = useAppStore();
  const { user } = useAuthStore();
  const [ranking, setRanking] = useState<RankingEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRanking();
  }, []);

  const fetchRanking = async () => {
    try {
      const groupId = user?.studentProfile?.groupId;
      if (!groupId) { setLoading(false); return; }
      const res = await fetch(`/api/ranking?groupId=${groupId}`);
      const json = await res.json();
      if (json.success) setRanking(json.data || []);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const getMedal = (pos: number) => {
    if (pos === 1) return '🥇';
    if (pos === 2) return '🥈';
    if (pos === 3) return '🥉';
    return `#${pos}`;
  };

  if (loading) {
    return <div>{[1,2,3,4,5].map(i => <div key={i} className="skeleton" style={{ height: '64px', borderRadius: 'var(--radius-sm)', marginBottom: '8px' }} />)}</div>;
  }

  return (
    <div>
      <h1 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '24px' }}>🏆 {t('ranking.title', locale)}</h1>

      {ranking.length === 0 ? (
        <div className="card" style={{ padding: '60px', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>🏆</div>
          <p style={{ color: 'var(--text-muted)' }}>{t('common.no.data', locale)}</p>
        </div>
      ) : (
        <div>
          {/* Top 3 */}
          {ranking.length >= 3 && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: '16px', marginBottom: '32px' }}>
              {[ranking[1], ranking[0], ranking[2]].map((r, i) => {
                const heights = ['140px', '180px', '120px'];
                const sizes = ['70px', '90px', '60px'];
                return (
                  <div key={r.position} style={{ textAlign: 'center' }}>
                    <div style={{
                      width: sizes[i],
                      height: sizes[i],
                      borderRadius: '50%',
                      background: i === 1 ? '#fef3c7' : i === 0 ? 'var(--bg)' : '#ffedd5',
                      border: '1px solid var(--border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: i === 1 ? '#d97706' : i === 0 ? 'var(--muted)' : '#b45309',
                      fontWeight: 600,
                      fontSize: i === 1 ? '32px' : '24px',
                      margin: '0 auto 12px',
                    }}>
                      {r.name.charAt(0)}
                    </div>
                    <div style={{
                      padding: '16px',
                      borderRadius: 'var(--radius)',
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border)',
                      height: heights[i],
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                      minWidth: '130px',
                    }}>
                      <div style={{ fontSize: '28px', marginBottom: '4px' }}>{getMedal(r.position)}</div>
                      <div style={{ fontWeight: 700, fontSize: '14px', marginBottom: '4px' }}>{r.name}</div>
                      <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--warning)' }}>⭐ {r.stars}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>🔥 {r.streak} kun</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Full List */}
          <div className="card" style={{ overflow: 'hidden' }}>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: '60px' }}>{t('ranking.position', locale)}</th>
                    <th>{t('ranking.student', locale)}</th>
                    <th style={{ textAlign: 'center' }}>{t('ranking.stars', locale)}</th>
                    <th style={{ textAlign: 'center' }}>{t('ranking.streak', locale)}</th>
                  </tr>
                </thead>
                <tbody>
                  {ranking.map((r) => {
                    const isMe = r.username === user?.username;
                    return (
                      <tr key={r.position} style={{
                        background: isMe ? 'var(--bg)' : undefined,
                      }}>
                        <td style={{ fontWeight: 700, fontSize: '18px' }}>{getMedal(r.position)}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div style={{
                              width: '36px',
                              height: '36px',
                              borderRadius: '50%',
                              background: isMe ? 'var(--text)' : 'var(--bg)',
                              border: isMe ? 'none' : '1px solid var(--border)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: isMe ? 'white' : 'var(--muted)',
                              fontWeight: 600,
                              fontSize: '14px',
                            }}>
                              {r.name.charAt(0)}
                            </div>
                            <div>
                              <div style={{ fontWeight: isMe ? 700 : 500, fontSize: '14px' }}>
                                {r.name} {isMe && <span style={{ fontSize: '11px', color: 'var(--primary)' }}>(Siz)</span>}
                              </div>
                              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>@{r.username}</div>
                            </div>
                          </div>
                        </td>
                        <td style={{ textAlign: 'center', fontWeight: 700, fontSize: '16px', color: 'var(--warning)' }}>
                          ⭐ {r.stars}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span className="badge badge-warning" style={{ fontSize: '12px' }}>🔥 {r.streak}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
