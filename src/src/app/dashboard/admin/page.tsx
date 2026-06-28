'use client';

import { useEffect, useState, useCallback } from 'react';
import { useAuthStore } from '@/store/auth-store';
import { useRouter } from 'next/navigation';

interface PendingStudent {
  id: string;
  name: string;
  email: string | null;
  studentId: string | null;
  groupName: string | null;
  createdAt: string;
}

interface Group { id: string; name: string; }
interface Subject { id: string; name: string; color: string; }

const DAYS = ['', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];

export default function AdminDashboardPage() {
  const { user } = useAuthStore();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<'teachers' | 'students' | 'schedule' | 'categories'>('teachers');
  const [loading, setLoading] = useState(true);

  // Shared reference data
  const [groups, setGroups] = useState<Group[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  // Teachers
  const [teachers, setTeachers] = useState<any[]>([]);

  // Student approval queue
  const [pending, setPending] = useState<PendingStudent[]>([]);
  const [pendingLoading, setPendingLoading] = useState(false);

  // Schedule & categories
  const [schedules, setSchedules] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);

  const [actionId, setActionId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modals
  const [teacherModal, setTeacherModal] = useState(false);
  const [teacherForm, setTeacherForm] = useState({ name: '', username: '', email: '', password: '', bio: '' });
  const [assignModal, setAssignModal] = useState<{ teacherProfileId: string; teacherName: string } | null>(null);
  const [assignForm, setAssignForm] = useState({ groupId: '', subjectId: '' });
  const [scheduleModal, setScheduleModal] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({ teacherId: '', groupId: '', subjectId: '', dayOfWeek: '1', startTime: '09:00', endTime: '10:30', room: '' });
  const [categoryModal, setCategoryModal] = useState(false);
  const [categoryForm, setCategoryForm] = useState({ name: '', color: '#6366f1' });

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchTeachers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/teachers');
      const json = await res.json();
      if (json.success) setTeachers(json.data || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  const fetchPending = useCallback(async () => {
    setPendingLoading(true);
    try {
      const res = await fetch('/api/teacher/students?status=PENDING');
      const json = await res.json();
      if (json.success) setPending(json.data?.students || []);
    } catch (e) { console.error(e); }
    finally { setPendingLoading(false); }
  }, []);

  const fetchSchedules = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/schedule');
      const json = await res.json();
      if (json.success) setSchedules(json.data || []);
    } catch (e) { console.error(e); }
  }, []);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/categories');
      const json = await res.json();
      if (json.success) setCategories(json.data || []);
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => {
    if (user && user.role !== 'ADMIN') {
      router.push('/dashboard');
      return;
    }
    if (user) {
      fetchTeachers();
      fetchPending();
      fetchSchedules();
      fetchCategories();
      Promise.all([
        fetch('/api/groups?limit=50').then(r => r.json()),
        fetch('/api/subjects').then(r => r.json()),
      ]).then(([g, s]) => {
        if (g.success) setGroups(g.data || []);
        if (s.success) setSubjects(s.data || []);
      }).catch(console.error);
    }
  }, [user, router, fetchTeachers, fetchPending, fetchSchedules, fetchCategories]);

  // ─── Student approval ───
  const handleApprove = async (id: string) => {
    setActionId(id);
    try {
      const res = await fetch(`/api/teacher/students/${id}/approve`, { method: 'PATCH' });
      const json = await res.json();
      if (json.success) { showToast('success', 'Talaba tasdiqlandi ✓'); setPending(p => p.filter(s => s.id !== id)); }
      else showToast('error', json.error || 'Xatolik');
    } catch { showToast('error', 'Xatolik yuz berdi'); }
    finally { setActionId(null); }
  };

  const handleReject = async (id: string) => {
    if (!confirm('Bu talabani rad etmoqchimisiz?')) return;
    setActionId(id);
    try {
      const res = await fetch(`/api/teacher/students/${id}/reject`, { method: 'PATCH' });
      const json = await res.json();
      if (json.success) { showToast('success', 'Talaba rad etildi'); setPending(p => p.filter(s => s.id !== id)); }
      else showToast('error', json.error || 'Xatolik');
    } catch { showToast('error', 'Xatolik yuz berdi'); }
    finally { setActionId(null); }
  };

  // ─── Teachers ───
  const handleCreateTeacher = async () => {
    if (!teacherForm.name.trim() || !teacherForm.username.trim() || !teacherForm.password.trim()) {
      showToast('error', 'Ism, username va parol talab qilinadi'); return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/teachers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(teacherForm),
      });
      const json = await res.json();
      if (json.success) {
        showToast('success', 'O\'qituvchi qo\'shildi ✓');
        setTeacherModal(false);
        setTeacherForm({ name: '', username: '', email: '', password: '', bio: '' });
        fetchTeachers();
      } else showToast('error', json.error || 'Xatolik');
    } catch { showToast('error', 'Xatolik yuz berdi'); }
    finally { setSaving(false); }
  };

  const handleDeleteTeacher = async (id: string, name: string) => {
    if (!confirm(`"${name}" o'qituvchini o'chirmoqchimisiz? Bu amalni qaytarib bo'lmaydi!`)) return;
    setActionId(id);
    try {
      const res = await fetch(`/api/admin/teachers/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) { showToast('success', 'O\'qituvchi o\'chirildi'); fetchTeachers(); }
      else showToast('error', json.error || 'Xatolik');
    } catch { showToast('error', 'Xatolik yuz berdi'); }
    finally { setActionId(null); }
  };

  const handleAssign = async () => {
    if (!assignModal || !assignForm.groupId || !assignForm.subjectId) {
      showToast('error', 'Guruh va fan tanlang'); return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teacherId: assignModal.teacherProfileId, groupId: assignForm.groupId, subjectId: assignForm.subjectId }),
      });
      const json = await res.json();
      if (json.success) {
        showToast('success', 'Biriktirildi ✓');
        setAssignModal(null);
        setAssignForm({ groupId: '', subjectId: '' });
        fetchTeachers();
      } else showToast('error', json.error || 'Xatolik');
    } catch { showToast('error', 'Xatolik yuz berdi'); }
    finally { setSaving(false); }
  };

  const handleRemoveAssignment = async (gtId: string) => {
    if (!confirm('Biriktirishni olib tashlamoqchimisiz?')) return;
    setActionId(gtId);
    try {
      const res = await fetch(`/api/admin/assign?id=${gtId}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) { showToast('success', 'Olib tashlandi'); fetchTeachers(); }
      else showToast('error', json.error || 'Xatolik');
    } catch { showToast('error', 'Xatolik yuz berdi'); }
    finally { setActionId(null); }
  };

  // ─── Schedule ───
  const handleCreateSchedule = async () => {
    const f = scheduleForm;
    if (!f.teacherId || !f.groupId || !f.subjectId || !f.room.trim()) {
      showToast('error', 'Barcha maydonlarni to\'ldiring'); return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(f),
      });
      const json = await res.json();
      if (json.success) {
        showToast('success', 'Dars jadvaliga qo\'shildi ✓');
        setScheduleModal(false);
        setScheduleForm({ teacherId: '', groupId: '', subjectId: '', dayOfWeek: '1', startTime: '09:00', endTime: '10:30', room: '' });
        fetchSchedules();
      } else showToast('error', json.error || 'Xatolik');
    } catch { showToast('error', 'Xatolik yuz berdi'); }
    finally { setSaving(false); }
  };

  const handleDeleteSchedule = async (id: string) => {
    if (!confirm('Bu darsni jadvaldan o\'chirmoqchimisiz?')) return;
    setActionId(id);
    try {
      const res = await fetch(`/api/admin/schedule/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) { showToast('success', 'O\'chirildi'); fetchSchedules(); }
      else showToast('error', json.error || 'Xatolik');
    } catch { showToast('error', 'Xatolik yuz berdi'); }
    finally { setActionId(null); }
  };

  // ─── Categories ───
  const handleCreateCategory = async () => {
    if (!categoryForm.name.trim()) { showToast('error', 'Nomi talab qilinadi'); return; }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(categoryForm),
      });
      const json = await res.json();
      if (json.success) {
        showToast('success', 'Kategoriya qo\'shildi ✓');
        setCategoryModal(false);
        setCategoryForm({ name: '', color: '#6366f1' });
        fetchCategories();
      } else showToast('error', json.error || 'Xatolik');
    } catch { showToast('error', 'Xatolik yuz berdi'); }
    finally { setSaving(false); }
  };

  if (!user || user.role !== 'ADMIN') return null;

  const tabBtn = (id: string, label: string, icon: string, badge?: number) => (
    <button key={id} onClick={() => setActiveTab(id as any)} className={`btn btn-sm ${activeTab === id ? 'btn-primary' : 'btn-ghost'}`}>
      {icon} {label}
      {!!badge && badge > 0 && (
        <span style={{ marginLeft: '6px', background: '#ef4444', color: '#fff', borderRadius: '99px', fontSize: '10px', fontWeight: 700, padding: '1px 6px' }}>{badge}</span>
      )}
    </button>
  );

  const inputStyle = { width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', outline: 'none', fontSize: '14px' };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px' }}>
        <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px' }}>🔑</div>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 700 }}>Admin Panel</h1>
          <p style={{ color: 'var(--text-muted)' }}>Tizimni to&apos;liq boshqarish</p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '8px', marginBottom: '24px', flexWrap: 'wrap' }}>
        {tabBtn('teachers', 'O\'qituvchilar', '👨‍🏫')}
        {tabBtn('students', 'Talabalar tasdiqlash', '🎓', pending.length)}
        {tabBtn('schedule', 'Dars jadvali', '📅')}
        {tabBtn('categories', 'Kategoriyalar', '📚')}
      </div>

      {/* ═══════════ TEACHERS ═══════════ */}
      {activeTab === 'teachers' && (
        <div className="card" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 600 }}>O&apos;qituvchilar ro&apos;yxati ({teachers.length})</h2>
            <button className="btn btn-primary btn-sm" onClick={() => setTeacherModal(true)}>➕ Yangi o&apos;qituvchi</button>
          </div>

          {loading ? (
            <div className="skeleton" style={{ height: '200px', borderRadius: 'var(--radius)' }} />
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-muted)', fontSize: '13px' }}>
                    <th style={{ padding: '12px', fontWeight: 500 }}>F.I.Sh</th>
                    <th style={{ padding: '12px', fontWeight: 500 }}>Login</th>
                    <th style={{ padding: '12px', fontWeight: 500 }}>Biriktirilgan fanlar/sinflar</th>
                    <th style={{ padding: '12px', fontWeight: 500 }}>Harakat</th>
                  </tr>
                </thead>
                <tbody>
                  {teachers.map(t => (
                    <tr key={t.id} style={{ borderBottom: '1px solid var(--border)', fontSize: '14px' }}>
                      <td style={{ padding: '12px' }}>
                        <div style={{ fontWeight: 500 }}>{t.name}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{t.email || '-'}</div>
                      </td>
                      <td style={{ padding: '12px' }}>{t.username}</td>
                      <td style={{ padding: '12px' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '4px' }}>
                          {t.teacherProfile?.groupTeachers?.map((gt: any) => (
                            <span key={gt.id} className="badge" style={{ background: `${gt.subject.color}15`, color: gt.subject.color, fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              {gt.subject.name} → {gt.group.name}
                              <span onClick={() => handleRemoveAssignment(gt.id)} style={{ cursor: 'pointer', opacity: actionId === gt.id ? 0.4 : 0.6, fontWeight: 700 }} title="Olib tashlash">✕</span>
                            </span>
                          ))}
                          {(!t.teacherProfile?.groupTeachers || t.teacherProfile.groupTeachers.length === 0) && (
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>—</span>
                          )}
                        </div>
                        <button
                          className="btn btn-ghost btn-sm"
                          style={{ fontSize: '11px', padding: '2px 6px', height: 'auto', minHeight: 'auto' }}
                          disabled={!t.teacherProfile}
                          onClick={() => { setAssignModal({ teacherProfileId: t.teacherProfile.id, teacherName: t.name }); setAssignForm({ groupId: '', subjectId: '' }); }}
                        >
                          + Biriktirish
                        </button>
                      </td>
                      <td style={{ padding: '12px' }}>
                        <button className="btn btn-ghost btn-sm" style={{ color: '#ef4444' }} disabled={actionId === t.id} onClick={() => handleDeleteTeacher(t.id, t.name)}>🗑️</button>
                      </td>
                    </tr>
                  ))}
                  {teachers.length === 0 && (
                    <tr><td colSpan={4} style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>O&apos;qituvchilar yo&apos;q</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ═══════════ STUDENTS ═══════════ */}
      {activeTab === 'students' && (
        <div className="card" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 600 }}>Tasdiqlashni kutayotgan talabalar ({pending.length})</h2>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>Face ID orqali ro&apos;yxatdan o&apos;tgan yangi talabalar</p>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => router.push('/dashboard/students')}>👥 Barcha talabalar</button>
          </div>

          {pendingLoading ? (
            <div className="skeleton" style={{ height: '160px', borderRadius: 'var(--radius)' }} />
          ) : pending.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: '36px', marginBottom: '12px' }}>📭</div>
              <p>Kutilayotgan talabalar yo&apos;q</p>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-muted)', fontSize: '13px' }}>
                    <th style={{ padding: '12px', fontWeight: 500 }}>F.I.Sh</th>
                    <th style={{ padding: '12px', fontWeight: 500 }}>Email</th>
                    <th style={{ padding: '12px', fontWeight: 500 }}>Talaba ID</th>
                    <th style={{ padding: '12px', fontWeight: 500, textAlign: 'center' }}>Amallar</th>
                  </tr>
                </thead>
                <tbody>
                  {pending.map((s) => (
                    <tr key={s.id} style={{ borderBottom: '1px solid var(--border)', fontSize: '14px' }}>
                      <td style={{ padding: '12px', fontWeight: 500 }}>{s.name}</td>
                      <td style={{ padding: '12px', color: 'var(--text-muted)', fontSize: '13px' }}>{s.email || '—'}</td>
                      <td style={{ padding: '12px' }}>
                        {s.studentId ? <span className="badge badge-blue" style={{ fontSize: '11px' }}>{s.studentId}</span> : <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>—</span>}
                      </td>
                      <td style={{ padding: '12px' }}>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                          <button onClick={() => handleApprove(s.id)} disabled={actionId === s.id} className="btn btn-sm" style={{ background: '#dcfce7', color: '#166534', border: 'none', fontSize: '11px', fontWeight: 600, padding: '4px 10px', opacity: actionId === s.id ? 0.5 : 1 }}>✓ Tasdiqlash</button>
                          <button onClick={() => handleReject(s.id)} disabled={actionId === s.id} className="btn btn-sm" style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: 'none', fontSize: '11px', fontWeight: 500, padding: '4px 10px', opacity: actionId === s.id ? 0.5 : 1 }}>✕ Rad etish</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ═══════════ SCHEDULE ═══════════ */}
      {activeTab === 'schedule' && (
        <div className="card" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 600 }}>Dars jadvali ({schedules.length})</h2>
            <button className="btn btn-primary btn-sm" onClick={() => setScheduleModal(true)}>➕ Dars qo&apos;shish</button>
          </div>
          {schedules.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: '36px', marginBottom: '12px' }}>📅</div>
              <p>Dars jadvali bo&apos;sh</p>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-muted)', fontSize: '13px' }}>
                    <th style={{ padding: '12px', fontWeight: 500 }}>Kun</th>
                    <th style={{ padding: '12px', fontWeight: 500 }}>Vaqt</th>
                    <th style={{ padding: '12px', fontWeight: 500 }}>Fan</th>
                    <th style={{ padding: '12px', fontWeight: 500 }}>Guruh</th>
                    <th style={{ padding: '12px', fontWeight: 500 }}>O&apos;qituvchi</th>
                    <th style={{ padding: '12px', fontWeight: 500 }}>Xona</th>
                    <th style={{ padding: '12px', fontWeight: 500 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {schedules.map((sc) => (
                    <tr key={sc.id} style={{ borderBottom: '1px solid var(--border)', fontSize: '14px' }}>
                      <td style={{ padding: '12px' }}>{DAYS[sc.dayOfWeek] || sc.dayOfWeek}</td>
                      <td style={{ padding: '12px' }}>{sc.startTime}–{sc.endTime}</td>
                      <td style={{ padding: '12px' }}><span className="badge" style={{ background: `${sc.subject?.color}15`, color: sc.subject?.color, fontSize: '11px' }}>{sc.subject?.name}</span></td>
                      <td style={{ padding: '12px' }}>{sc.group?.name}</td>
                      <td style={{ padding: '12px' }}>{sc.teacher?.user?.name}</td>
                      <td style={{ padding: '12px' }}>{sc.room}</td>
                      <td style={{ padding: '12px' }}>
                        <button className="btn btn-ghost btn-sm" style={{ color: '#ef4444' }} disabled={actionId === sc.id} onClick={() => handleDeleteSchedule(sc.id)}>🗑️</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ═══════════ CATEGORIES ═══════════ */}
      {activeTab === 'categories' && (
        <div className="card" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 600 }}>Material kategoriyalari ({categories.length})</h2>
            <button className="btn btn-primary btn-sm" onClick={() => setCategoryModal(true)}>➕ Yangi kategoriya</button>
          </div>
          {categories.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: '36px', marginBottom: '12px' }}>📚</div>
              <p>Kategoriyalar yo&apos;q</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              {categories.map((c) => (
                <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg)' }}>
                  <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: c.color, display: 'inline-block' }} />
                  <span style={{ fontWeight: 500, fontSize: '14px' }}>{c.name}</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>({c._count?.materials ?? 0})</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ═══════════ MODALS ═══════════ */}
      {teacherModal && (
        <div className="modal-overlay" onClick={() => setTeacherModal(false)}>
          <div className="modal-content" style={{ padding: '28px', maxWidth: '440px' }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontWeight: 700, marginBottom: '16px' }}>➕ Yangi o&apos;qituvchi</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input style={inputStyle} placeholder="F.I.Sh *" value={teacherForm.name} onChange={e => setTeacherForm({ ...teacherForm, name: e.target.value })} />
              <input style={inputStyle} placeholder="Username (login) *" value={teacherForm.username} onChange={e => setTeacherForm({ ...teacherForm, username: e.target.value })} />
              <input style={inputStyle} placeholder="Email (ixtiyoriy)" value={teacherForm.email} onChange={e => setTeacherForm({ ...teacherForm, email: e.target.value })} />
              <input style={inputStyle} type="password" placeholder="Parol *" value={teacherForm.password} onChange={e => setTeacherForm({ ...teacherForm, password: e.target.value })} />
              <input style={inputStyle} placeholder="Bio (ixtiyoriy)" value={teacherForm.bio} onChange={e => setTeacherForm({ ...teacherForm, bio: e.target.value })} />
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button className="btn btn-secondary" onClick={() => setTeacherModal(false)}>Bekor qilish</button>
              <button className="btn btn-primary" onClick={handleCreateTeacher} disabled={saving}>{saving ? '⏳' : '✓'} Qo&apos;shish</button>
            </div>
          </div>
        </div>
      )}

      {assignModal && (
        <div className="modal-overlay" onClick={() => setAssignModal(null)}>
          <div className="modal-content" style={{ padding: '28px', maxWidth: '420px' }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontWeight: 700, marginBottom: '16px' }}>📎 Biriktirish</h2>
            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '16px' }}><strong>{assignModal.teacherName}</strong> ni guruh va fanga biriktiring:</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <select style={inputStyle} value={assignForm.subjectId} onChange={e => setAssignForm({ ...assignForm, subjectId: e.target.value })}>
                <option value="">Fan tanlang...</option>
                {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <select style={inputStyle} value={assignForm.groupId} onChange={e => setAssignForm({ ...assignForm, groupId: e.target.value })}>
                <option value="">Guruh tanlang...</option>
                {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button className="btn btn-secondary" onClick={() => setAssignModal(null)}>Bekor qilish</button>
              <button className="btn btn-primary" onClick={handleAssign} disabled={saving || !assignForm.groupId || !assignForm.subjectId}>{saving ? '⏳' : '✓'} Biriktirish</button>
            </div>
          </div>
        </div>
      )}

      {scheduleModal && (
        <div className="modal-overlay" onClick={() => setScheduleModal(false)}>
          <div className="modal-content" style={{ padding: '28px', maxWidth: '460px' }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontWeight: 700, marginBottom: '16px' }}>📅 Dars qo&apos;shish</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <select style={inputStyle} value={scheduleForm.teacherId} onChange={e => setScheduleForm({ ...scheduleForm, teacherId: e.target.value })}>
                <option value="">O&apos;qituvchi tanlang...</option>
                {teachers.filter(t => t.teacherProfile).map(t => <option key={t.id} value={t.teacherProfile.id}>{t.name}</option>)}
              </select>
              <select style={inputStyle} value={scheduleForm.subjectId} onChange={e => setScheduleForm({ ...scheduleForm, subjectId: e.target.value })}>
                <option value="">Fan tanlang...</option>
                {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <select style={inputStyle} value={scheduleForm.groupId} onChange={e => setScheduleForm({ ...scheduleForm, groupId: e.target.value })}>
                <option value="">Guruh tanlang...</option>
                {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
              <select style={inputStyle} value={scheduleForm.dayOfWeek} onChange={e => setScheduleForm({ ...scheduleForm, dayOfWeek: e.target.value })}>
                {[1, 2, 3, 4, 5, 6].map(d => <option key={d} value={d}>{DAYS[d]}</option>)}
              </select>
              <div style={{ display: 'flex', gap: '12px' }}>
                <input style={inputStyle} type="time" value={scheduleForm.startTime} onChange={e => setScheduleForm({ ...scheduleForm, startTime: e.target.value })} />
                <input style={inputStyle} type="time" value={scheduleForm.endTime} onChange={e => setScheduleForm({ ...scheduleForm, endTime: e.target.value })} />
              </div>
              <input style={inputStyle} placeholder="Xona (masalan: 301-xona) *" value={scheduleForm.room} onChange={e => setScheduleForm({ ...scheduleForm, room: e.target.value })} />
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button className="btn btn-secondary" onClick={() => setScheduleModal(false)}>Bekor qilish</button>
              <button className="btn btn-primary" onClick={handleCreateSchedule} disabled={saving}>{saving ? '⏳' : '✓'} Qo&apos;shish</button>
            </div>
          </div>
        </div>
      )}

      {categoryModal && (
        <div className="modal-overlay" onClick={() => setCategoryModal(false)}>
          <div className="modal-content" style={{ padding: '28px', maxWidth: '380px' }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontWeight: 700, marginBottom: '16px' }}>📚 Yangi kategoriya</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input style={inputStyle} placeholder="Kategoriya nomi *" value={categoryForm.name} onChange={e => setCategoryForm({ ...categoryForm, name: e.target.value })} />
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <label style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Rang:</label>
                <input type="color" value={categoryForm.color} onChange={e => setCategoryForm({ ...categoryForm, color: e.target.value })} style={{ width: '48px', height: '36px', borderRadius: '8px', border: '1px solid var(--border)', cursor: 'pointer', background: 'transparent' }} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button className="btn btn-secondary" onClick={() => setCategoryModal(false)}>Bekor qilish</button>
              <button className="btn btn-primary" onClick={handleCreateCategory} disabled={saving}>{saving ? '⏳' : '✓'} Qo&apos;shish</button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className={`toast toast-${toast.type}`}>{toast.message}</div>}
    </div>
  );
}
