'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';
import { useAppStore } from '@/store/app-store';
import { t } from '@/lib/i18n';
import { formatDate } from '@/lib/format-date';

interface Student {
  id: string;
  name: string;
  email: string | null;
  studentId: string | null;
  groupId: string | null;
  groupName: string | null;
  status: string;
  createdAt: string;
  approvedBy: string | null;
  approvedAt: string | null;
}

interface Counts {
  pending: number;
  verified: number;
  rejected: number;
}

interface Group {
  id: string;
  name: string;
}

export default function StudentsManagementPage() {
  const { user } = useAuthStore();
  const { locale } = useAppStore();
  const router = useRouter();
  const [students, setStudents] = useState<Student[]>([]);
  const [counts, setCounts] = useState<Counts>({ pending: 0, verified: 0, rejected: 0 });
  const [activeTab, setActiveTab] = useState<'PENDING' | 'VERIFIED' | 'REJECTED'>('VERIFIED');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Groups for assignment
  const [groups, setGroups] = useState<Group[]>([]);
  const [assignModal, setAssignModal] = useState<Student | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState('');

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ status: activeTab });
      if (search.trim()) params.set('search', search.trim());

      const res = await fetch(`/api/teacher/students?${params}`);
      const data = await res.json();
      if (data.success) {
        setStudents(data.data.students || []);
        setCounts(data.data.counts || { pending: 0, verified: 0, rejected: 0 });
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [activeTab, search]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  useEffect(() => {
    fetch('/api/groups').then(r => r.json()).then(d => {
      if (d.success) setGroups(d.data || []);
    });
  }, []);

  const handleApprove = async (studentId: string) => {
    setActionLoading(studentId);
    try {
      const res = await fetch(`/api/teacher/students/${studentId}/approve`, {
        method: 'PATCH',
      });
      const data = await res.json();
      if (data.success) {
        showToast('success', 'Talaba tasdiqlandi ✓');
        fetchStudents();
      } else {
        showToast('error', data.error || 'Xatolik');
      }
    } catch {
      showToast('error', 'Xatolik yuz berdi');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (studentId: string) => {
    if (!confirm('Bu talabani rad etmoqchimisiz?')) return;

    setActionLoading(studentId);
    try {
      const res = await fetch(`/api/teacher/students/${studentId}/reject`, {
        method: 'PATCH',
      });
      const data = await res.json();
      if (data.success) {
        showToast('success', 'Talaba rad etildi');
        fetchStudents();
      } else {
        showToast('error', data.error || 'Xatolik');
      }
    } catch {
      showToast('error', 'Xatolik yuz berdi');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (student: Student) => {
    if (!confirm(`"${student.name}" talabani butunlay o'chirmoqchimisiz? Bu amalni qaytarib bo'lmaydi!`)) return;
    setActionLoading(student.id);
    try {
      const res = await fetch(`/api/teacher/students/${student.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        showToast('success', 'Talaba o\'chirildi');
        fetchStudents();
      } else {
        showToast('error', data.error || 'Xatolik');
      }
    } catch {
      showToast('error', 'Xatolik yuz berdi');
    } finally {
      setActionLoading(null);
    }
  };

  const handleAssignGroup = async () => {
    if (!assignModal || !selectedGroupId) return;
    setActionLoading(assignModal.id);
    try {
      const res = await fetch(`/api/teacher/students/${assignModal.id}/group`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groupId: selectedGroupId }),
      });
      const data = await res.json();
      if (data.success) {
        showToast('success', data.data?.message || 'Guruhga tayinlandi');
        setAssignModal(null);
        setSelectedGroupId('');
        fetchStudents();
      } else {
        showToast('error', data.error || 'Xatolik');
      }
    } catch {
      showToast('error', 'Xatolik yuz berdi');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRemoveFromGroup = async (student: Student) => {
    if (!confirm(`"${student.name}" talabani guruhdan chiqarmoqchimisiz?`)) return;
    setActionLoading(student.id);
    try {
      const res = await fetch(`/api/teacher/students/${student.id}/group`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        showToast('success', 'Guruhdan chiqarildi');
        fetchStudents();
      } else {
        showToast('error', data.error || 'Xatolik');
      }
    } catch {
      showToast('error', 'Xatolik yuz berdi');
    } finally {
      setActionLoading(null);
    }
  };

  if (user?.role !== 'TEACHER' && user?.role !== 'ADMIN') {
    return (
      <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
        Bu sahifa faqat o&apos;qituvchilar uchun.
      </div>
    );
  }

  const tabs = [
    { key: 'VERIFIED' as const, label: '✅ Tasdiqlangan', count: counts.verified, color: '#22c55e' },
    { key: 'PENDING' as const, label: '⏳ Kutilmoqda', count: counts.pending, color: '#d97706' },
    { key: 'REJECTED' as const, label: '❌ Rad etilgan', count: counts.rejected, color: '#ef4444' },
  ];

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 700 }}>
          👥 {t('nav.students', locale)}
        </h1>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            style={{
              padding: '8px 16px',
              borderRadius: '99px',
              border: `1px solid ${activeTab === tab.key ? tab.color : 'var(--border)'}`,
              background: activeTab === tab.key ? `${tab.color}15` : 'transparent',
              color: activeTab === tab.key ? tab.color : 'var(--text-muted)',
              cursor: 'pointer',
              fontSize: '13px',
              fontWeight: activeTab === tab.key ? 600 : 400,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.2s',
            }}
          >
            {tab.label}
            {tab.count > 0 && (
              <span style={{
                background: activeTab === tab.key ? tab.color : 'var(--border)',
                color: activeTab === tab.key ? '#fff' : 'var(--text-muted)',
                borderRadius: '99px',
                padding: '1px 7px',
                fontSize: '11px',
                fontWeight: 600,
              }}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Search */}
      <div style={{ marginBottom: '16px' }}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Ism, email yoki ID bo'yicha qidirish..."
          className="input"
          style={{ maxWidth: '400px' }}
        />
      </div>

      {/* Assign Group Modal */}
      {assignModal && (
        <div className="modal-overlay" onClick={() => setAssignModal(null)}>
          <div className="modal-content" style={{ padding: '28px', maxWidth: '420px' }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontWeight: 700, marginBottom: '16px' }}>📋 Guruhga tayinlash</h2>
            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
              <strong>{assignModal.name}</strong> talabani quyidagi guruhga tayinlang:
            </p>
            <select className="input" value={selectedGroupId} onChange={e => setSelectedGroupId(e.target.value)} style={{ marginBottom: '20px' }}>
              <option value="">Guruh tanlang...</option>
              {groups.map(g => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setAssignModal(null)}>Bekor qilish</button>
              <button className="btn btn-primary" onClick={handleAssignGroup} disabled={!selectedGroupId || actionLoading === assignModal.id}>
                {actionLoading === assignModal.id ? '⏳' : '✓'} Tayinlash
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton" style={{ height: '56px', borderRadius: '8px' }} />
          ))}
        </div>
      ) : students.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '48px',
          color: 'var(--text-muted)',
        }}>
          <div style={{ fontSize: '40px', marginBottom: '12px' }}>
            {activeTab === 'PENDING' ? '📭' : activeTab === 'VERIFIED' ? '✅' : '🚫'}
          </div>
          <p style={{ fontSize: '15px' }}>
            {activeTab === 'PENDING'
              ? 'Kutilayotgan talabalar yo\'q'
              : activeTab === 'VERIFIED'
              ? 'Tasdiqlangan talabalar yo\'q'
              : 'Rad etilgan talabalar yo\'q'}
          </p>
        </div>
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Ism</th>
                <th>Email</th>
                <th>Talaba ID</th>
                <th>Guruh</th>
                <th>Sana</th>
                {activeTab === 'VERIFIED' && <th>Tasdiqlagan</th>}
                <th style={{ textAlign: 'center' }}>Amallar</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.id}>
                  <td style={{ fontWeight: 500 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{
                        width: '32px', height: '32px', borderRadius: '50%',
                        background: '#dbeafe', color: '#1e40af',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '12px', fontWeight: 600, flexShrink: 0,
                      }}>
                        {student.name.charAt(0).toUpperCase()}
                      </div>
                      <span
                        style={{ cursor: 'pointer', textDecoration: 'none' }}
                        onClick={() => router.push(`/dashboard/students/${student.id}`)}
                        onMouseEnter={e => (e.currentTarget.style.color = 'var(--primary)')}
                        onMouseLeave={e => (e.currentTarget.style.color = 'inherit')}
                      >
                        {student.name}
                      </span>
                    </div>
                  </td>
                  <td style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
                    {student.email || '—'}
                  </td>
                  <td>
                    {student.studentId ? (
                      <span className="badge badge-blue" style={{ fontSize: '11px' }}>
                        {student.studentId}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>—</span>
                    )}
                  </td>
                  <td>
                    {student.groupName ? (
                      <span className="badge badge-primary" style={{ fontSize: '11px' }}>
                        {student.groupName}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>Tayinlanmagan</span>
                    )}
                  </td>
                  <td style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    {formatDate(student.createdAt, 'd MMM, yyyy', locale)}
                  </td>
                  {activeTab === 'VERIFIED' && (
                    <td style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      {student.approvedBy || '—'}
                    </td>
                  )}
                  <td>
                    <div style={{ display: 'flex', gap: '4px', justifyContent: 'center', flexWrap: 'wrap' }}>
                      {activeTab === 'PENDING' && (
                        <>
                          <button
                            onClick={() => handleApprove(student.id)}
                            disabled={actionLoading === student.id}
                            className="btn btn-sm"
                            style={{
                              background: '#dcfce7', color: '#166534', border: 'none',
                              fontSize: '11px', fontWeight: 600, padding: '4px 10px',
                              opacity: actionLoading === student.id ? 0.5 : 1,
                            }}
                          >
                            ✓ Tasdiqlash
                          </button>
                          <button
                            onClick={() => handleReject(student.id)}
                            disabled={actionLoading === student.id}
                            className="btn btn-sm"
                            style={{
                              background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: 'none',
                              fontSize: '11px', fontWeight: 500, padding: '4px 10px',
                              opacity: actionLoading === student.id ? 0.5 : 1,
                            }}
                          >
                            ✕ Rad etish
                          </button>
                        </>
                      )}
                      {activeTab === 'VERIFIED' && (
                        <>
                          <button
                            onClick={() => router.push(`/dashboard/students/${student.id}`)}
                            className="btn btn-sm btn-secondary"
                            style={{ fontSize: '11px', padding: '4px 10px' }}
                            title="O'quv jarayonini ko'rish"
                          >
                            📊
                          </button>
                          <button
                            onClick={() => { setAssignModal(student); setSelectedGroupId(student.groupId || ''); }}
                            className="btn btn-sm btn-secondary"
                            style={{ fontSize: '11px', padding: '4px 10px' }}
                            title="Guruhga tayinlash"
                          >
                            📋
                          </button>
                          {student.groupName && (
                            <button
                              onClick={() => handleRemoveFromGroup(student)}
                              disabled={actionLoading === student.id}
                              className="btn btn-sm"
                              style={{
                                background: 'rgba(245,158,11,0.1)', color: '#d97706', border: 'none',
                                fontSize: '11px', padding: '4px 10px',
                                opacity: actionLoading === student.id ? 0.5 : 1,
                              }}
                              title="Guruhdan chiqarish"
                            >
                              ↩
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete(student)}
                            disabled={actionLoading === student.id}
                            className="btn btn-sm"
                            style={{
                              background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: 'none',
                              fontSize: '11px', padding: '4px 10px',
                              opacity: actionLoading === student.id ? 0.5 : 1,
                            }}
                            title="O'chirish"
                          >
                            🗑️
                          </button>
                        </>
                      )}
                      {activeTab === 'REJECTED' && (
                        <>
                          <button
                            onClick={() => handleApprove(student.id)}
                            disabled={actionLoading === student.id}
                            className="btn btn-sm"
                            style={{
                              background: '#dcfce7', color: '#166534', border: 'none',
                              fontSize: '11px', fontWeight: 600, padding: '4px 10px',
                              opacity: actionLoading === student.id ? 0.5 : 1,
                            }}
                          >
                            ✓ Qayta tasdiqlash
                          </button>
                          <button
                            onClick={() => handleDelete(student)}
                            disabled={actionLoading === student.id}
                            className="btn btn-sm"
                            style={{
                              background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: 'none',
                              fontSize: '11px', padding: '4px 10px',
                              opacity: actionLoading === student.id ? 0.5 : 1,
                            }}
                          >
                            🗑️ O&apos;chirish
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className={`toast toast-${toast.type}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
