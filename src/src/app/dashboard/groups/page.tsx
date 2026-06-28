'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/store/app-store';
import { useAuthStore } from '@/store/auth-store';
import { t } from '@/lib/i18n';

interface GroupStudent {
  id: string;
  studentId: string | null;
  stars: number;
  user: { id: string; name: string; avatar: string | null; username: string | null };
}

interface Group {
  id: string;
  name: string;
  description: string;
  code: string;
  _count: { students: number; groupTeachers: number; exams: number; materials: number };
  groupTeachers: Array<{
    teacher: { user: { name: string } };
    subject: { name: string; color: string };
  }>;
}

export default function GroupsPage() {
  const { locale } = useAppStore();
  const { user } = useAuthStore();
  const router = useRouter();
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');

  // Edit state
  const [editGroup, setEditGroup] = useState<Group | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [saving, setSaving] = useState(false);

  // Students modal
  const [studentsModal, setStudentsModal] = useState<Group | null>(null);
  const [groupStudents, setGroupStudents] = useState<GroupStudent[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);

  const isTeacher = user?.role === 'TEACHER' || user?.role === 'ADMIN';
  // Groups are admin-managed: only admins can create/edit/delete. Teachers see
  // their assigned groups (the API filters the list) and can view students.
  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => { fetchGroups(); }, []);

  const fetchGroups = async () => {
    try {
      const res = await fetch('/api/groups');
      const json = await res.json();
      if (json.success) setGroups(json.data || []);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const createGroup = async () => {
    if (!newName.trim()) return;
    try {
      const res = await fetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName, description: newDesc }),
      });
      const json = await res.json();
      if (json.success) {
        setShowCreate(false);
        setNewName('');
        setNewDesc('');
        fetchGroups();
      } else {
        alert(json.error || 'Guruh yaratib bo\'lmadi');
      }
    } catch (err) {
      console.error(err);
      alert('Guruh yaratishda xatolik yuz berdi');
    }
  };

  const handleEdit = (group: Group) => {
    setEditGroup(group);
    setEditName(group.name);
    setEditDesc(group.description || '');
  };

  const handleUpdate = async () => {
    if (!editGroup || !editName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/groups/${editGroup.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editName, description: editDesc }),
      });
      const json = await res.json();
      if (json.success) {
        setEditGroup(null);
        fetchGroups();
      }
    } catch (err) { console.error(err); }
    finally { setSaving(false); }
  };

  const deleteGroup = async (id: string) => {
    if (!confirm('Guruhni o\'chirishni tasdiqlaysizmi?')) return;
    try {
      await fetch(`/api/groups/${id}`, { method: 'DELETE' });
      fetchGroups();
    } catch (err) { console.error(err); }
  };

  const openStudentsModal = async (group: Group) => {
    setStudentsModal(group);
    setLoadingStudents(true);
    try {
      const res = await fetch(`/api/groups/${group.id}`);
      const json = await res.json();
      if (json.success) {
        setGroupStudents(json.data.students || []);
      }
    } catch (err) { console.error(err); }
    finally { setLoadingStudents(false); }
  };

  const removeStudentFromGroup = async (studentUserId: string) => {
    if (!confirm('Talabani guruhdan chiqarmoqchimisiz?')) return;
    try {
      const res = await fetch(`/api/teacher/students/${studentUserId}/group`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        setGroupStudents(prev => prev.filter(s => s.user.id !== studentUserId));
        fetchGroups(); // refresh counts
      }
    } catch (err) { console.error(err); }
  };

  if (loading) {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
        {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: '200px', borderRadius: 'var(--radius)' }} />)}
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 700 }}>👥 {t('groups.title', locale)}</h1>
        {isAdmin && (
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            ➕ {t('groups.create', locale)}
          </button>
        )}
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal-content" style={{ padding: '28px' }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontWeight: 700, marginBottom: '20px' }}>➕ {t('groups.create', locale)}</h2>
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                {t('groups.name', locale)} *
              </label>
              <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Masalan: 11-A sinf" />
            </div>
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                Tavsif
              </label>
              <textarea className="input" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Guruh haqida qisqa tavsif" rows={3} style={{ resize: 'vertical' }} />
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setShowCreate(false)}>{t('common.cancel', locale)}</button>
              <button className="btn btn-primary" onClick={createGroup}>{t('common.save', locale)}</button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editGroup && (
        <div className="modal-overlay" onClick={() => setEditGroup(null)}>
          <div className="modal-content" style={{ padding: '28px' }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontWeight: 700, marginBottom: '20px' }}>✏️ Guruhni tahrirlash</h2>
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                {t('groups.name', locale)} *
              </label>
              <input className="input" value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                Tavsif
              </label>
              <textarea className="input" value={editDesc} onChange={(e) => setEditDesc(e.target.value)} rows={3} style={{ resize: 'vertical' }} />
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setEditGroup(null)}>{t('common.cancel', locale)}</button>
              <button className="btn btn-primary" onClick={handleUpdate} disabled={saving}>
                {saving ? '⏳ Saqlanmoqda...' : '💾 Saqlash'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Students List Modal */}
      {studentsModal && (
        <div className="modal-overlay" onClick={() => setStudentsModal(null)}>
          <div className="modal-content" style={{ padding: '28px', maxWidth: '560px' }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontWeight: 700, marginBottom: '4px' }}>👥 {studentsModal.name} — Talabalar</h2>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '20px' }}>
              {groupStudents.length} ta talaba
            </p>

            {loadingStudents ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {[1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: '48px', borderRadius: '8px' }} />)}
              </div>
            ) : groupStudents.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                <div style={{ fontSize: '36px', marginBottom: '8px' }}>📭</div>
                <p>Bu guruhda talabalar yo&apos;q</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '400px', overflowY: 'auto' }}>
                {groupStudents.map((s, i) => (
                  <div key={s.id} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--border)',
                    background: 'var(--bg)',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span style={{
                        width: '28px', height: '28px', borderRadius: '50%',
                        background: '#dbeafe', color: '#1e40af',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '12px', fontWeight: 600, flexShrink: 0,
                      }}>
                        {i + 1}
                      </span>
                      <div>
                        <div
                          style={{ fontWeight: 500, fontSize: '14px', cursor: 'pointer' }}
                          onClick={() => { setStudentsModal(null); router.push(`/dashboard/students/${s.user.id}`); }}
                          onMouseEnter={e => (e.currentTarget.style.color = 'var(--primary)')}
                          onMouseLeave={e => (e.currentTarget.style.color = 'inherit')}
                        >
                          {s.user.name}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                          ⭐ {s.stars} yulduz
                          {s.studentId && <span> · 🆔 {s.studentId}</span>}
                        </div>
                      </div>
                    </div>
                    {isTeacher && (
                      <button
                        onClick={() => removeStudentFromGroup(s.user.id)}
                        className="btn btn-sm"
                        style={{
                          background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: 'none',
                          fontSize: '11px', padding: '4px 10px', flexShrink: 0,
                        }}
                        title="Guruhdan chiqarish"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button className="btn btn-secondary" onClick={() => setStudentsModal(null)}>Yopish</button>
            </div>
          </div>
        </div>
      )}

      {groups.length === 0 ? (
        <div className="card" style={{ padding: '60px', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>📁</div>
          <p style={{ color: 'var(--text-muted)', fontSize: '16px' }}>{t('groups.no.groups', locale)}</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
          {groups.map((group) => (
            <div key={group.id} className="card" style={{ padding: '24px', position: 'relative' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                <div>
                  <h3 style={{ fontWeight: 700, fontSize: '18px', marginBottom: '4px' }}>{group.name}</h3>
                  <span className="badge badge-primary" style={{ fontSize: '11px' }}>🔑 {group.code}</span>
                </div>
                {isAdmin && (
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => handleEdit(group)} title="Tahrirlash">✏️</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => deleteGroup(group.id)} title={t('groups.delete', locale)}>🗑️</button>
                  </div>
                )}
              </div>

              {group.description && (
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px' }}>{group.description}</p>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '16px' }}>
                {[
                  { icon: '👥', label: t('groups.students', locale), value: group._count.students },
                  { icon: '👨‍🏫', label: t('groups.teachers', locale), value: group._count.groupTeachers },
                  { icon: '📝', label: t('exams.title', locale), value: group._count.exams },
                  { icon: '📚', label: t('library.title', locale), value: group._count.materials },
                ].map((stat, i) => (
                  <div key={i} style={{
                    padding: '10px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg)',
                    textAlign: 'center',
                  }}>
                    <div style={{ fontSize: '18px', fontWeight: 700 }}>{stat.value}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{stat.icon} {stat.label}</div>
                  </div>
                ))}
              </div>

              {group.groupTeachers.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
                  {group.groupTeachers.map((gt, i) => (
                    <span key={i} className="badge" style={{
                      background: `${gt.subject.color}15`,
                      color: gt.subject.color,
                      fontSize: '11px',
                    }}>
                      {gt.subject.name}
                    </span>
                  ))}
                </div>
              )}

              {/* View Students Button */}
              {isTeacher && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => openStudentsModal(group)}
                  style={{ width: '100%', fontSize: '12px' }}
                >
                  👥 Talabalarni ko&apos;rish ({group._count.students})
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
