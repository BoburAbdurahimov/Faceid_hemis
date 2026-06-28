'use client';

import { useEffect, useState, useRef } from 'react';
import { useAppStore } from '@/store/app-store';
import { useAuthStore } from '@/store/auth-store';
import { t } from '@/lib/i18n';
import { formatDate } from '@/lib/format-date';
import { uploadFile } from '@/lib/upload-client';

interface Material {
  id: string;
  title: string;
  description: string;
  fileUrl: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  createdAt: string;
  subject: { name: string; color: string };
  group: { name: string };
}

const fileIcons: Record<string, string> = {
  'application/pdf': '📕',
  'application/msword': '📘',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '📘',
  'application/vnd.ms-excel': '📗',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '📗',
  'application/vnd.ms-powerpoint': '📙',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '📙',
  'image/jpeg': '🖼️',
  'image/png': '🖼️',
};

export default function LibraryPage() {
  const { locale } = useAppStore();
  const { user } = useAuthStore();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [groupId, setGroupId] = useState('');
  const [uploadCategoryId, setUploadCategoryId] = useState('');
  const [subjects, setSubjects] = useState<Array<{ id: string; name: string }>>([]);
  const [groups, setGroups] = useState<Array<{ id: string; name: string }>>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategoryId, setFilterCategoryId] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const fileRef = useRef<HTMLInputElement>(null);

  // Edit state
  const [editMaterial, setEditMaterial] = useState<Material | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [saving, setSaving] = useState(false);

  const isTeacher = user?.role === 'TEACHER' || user?.role === 'ADMIN';

  useEffect(() => {
    fetchMaterials();
    fetchCategories();
    if (isTeacher) {
      fetchSubjects();
      fetchGroups();
    }
  }, [page, searchQuery, filterCategoryId]);

  const fetchCategories = async () => {
    const res = await fetch('/api/admin/categories');
    const json = await res.json();
    if (json.success) setCategories(json.data || []);
  };

  const fetchMaterials = async () => {
    try {
      const query = new URLSearchParams({ page: String(page), limit: '12' });
      if (searchQuery) query.append('search', searchQuery);
      if (filterCategoryId) query.append('categoryId', filterCategoryId);
      
      const res = await fetch(`/api/materials?${query.toString()}`);
      const json = await res.json();
      if (json.success) {
        setMaterials(json.data || []);
        setTotalPages(json.pagination?.totalPages || 1);
      }
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const fetchSubjects = async () => {
    const res = await fetch('/api/subjects');
    const json = await res.json();
    if (json.success) setSubjects(json.data || []);
  };

  const fetchGroups = async () => {
    const res = await fetch('/api/groups');
    const json = await res.json();
    if (json.success) setGroups(json.data || []);
  };

  const handleUpload = async () => {
    const file = fileRef.current?.files?.[0];
    setUploadError('');

    if (!title) { setUploadError('Sarlavha kiritish shart'); return; }
    if (!subjectId) { setUploadError('Fan tanlash shart'); return; }
    if (!groupId) { setUploadError('Guruh tanlash shart'); return; }
    if (!file) { setUploadError('Fayl tanlash shart'); return; }

    setUploading(true);
    try {
      const uploaded = await uploadFile(file);

      const res = await fetch('/api/materials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title, description,
          fileUrl: uploaded.url,
          fileName: uploaded.fileName,
          fileType: uploaded.fileType,
          fileSize: uploaded.fileSize,
          subjectId, groupId, categoryId: uploadCategoryId,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || json.message || `Material saqlanmadi (${res.status})`);
      }

      setShowUpload(false);
      setTitle(''); setDescription(''); setSubjectId(''); setGroupId(''); setUploadCategoryId(''); setUploadError('');
      if (fileRef.current) fileRef.current.value = '';
      fetchMaterials();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Noma\'lum xatolik yuz berdi';
      setUploadError(message);
      console.error('Upload error:', err);
    }
    finally { setUploading(false); }
  };

  const handleEdit = (mat: Material) => {
    setEditMaterial(mat);
    setEditTitle(mat.title);
    setEditDesc(mat.description || '');
  };

  const handleUpdate = async () => {
    if (!editMaterial || !editTitle.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/materials/${editMaterial.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: editTitle, description: editDesc }),
      });
      const json = await res.json();
      if (json.success) {
        setEditMaterial(null);
        fetchMaterials();
      }
    } catch (err) { console.error(err); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Bu materialni o\'chirishni tasdiqlaysizmi?')) return;
    try {
      await fetch(`/api/materials/${id}`, { method: 'DELETE' });
      fetchMaterials();
    } catch (err) { console.error(err); }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  if (loading) {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
        {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="skeleton" style={{ height: '180px', borderRadius: 'var(--radius)' }} />)}
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 700 }}>📚 {t('library.title', locale)}</h1>
        {isTeacher && (
          <button className="btn btn-primary" onClick={() => setShowUpload(true)}>
            📤 {t('library.upload', locale)}
          </button>
        )}
      </div>

      <div style={{ display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
        <input 
          type="text" 
          className="input" 
          placeholder="Kutubxonadan izlash..." 
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          style={{ flex: 1, minWidth: '200px' }}
        />
        <select 
          className="input" 
          value={filterCategoryId} 
          onChange={e => setFilterCategoryId(e.target.value)}
          style={{ width: '200px' }}
        >
          <option value="">Barcha kategoriyalar</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {/* Upload Modal */}
      {showUpload && (
        <div className="modal-overlay" onClick={() => { setShowUpload(false); setUploadError(''); }}>
          <div className="modal-content" style={{ padding: '28px' }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontWeight: 700, marginBottom: '20px' }}>📤 {t('library.upload', locale)}</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  {t('library.file.title', locale)} *
                </label>
                <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Material sarlavhasi" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  {t('library.file.description', locale)}
                </label>
                <textarea className="input" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} style={{ resize: 'vertical' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    {t('library.file.subject', locale)} *
                  </label>
                  <select className="input" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                    <option value="">Tanlang...</option>
                    {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    Guruh *
                  </label>
                  <select className="input" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
                    <option value="">Tanlang...</option>
                    {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    Kategoriya
                  </label>
                  <select className="input" value={uploadCategoryId} onChange={(e) => setUploadCategoryId(e.target.value)}>
                    <option value="">Kategoriyasiz</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  Fayl *
                </label>
                <input
                  ref={fileRef}
                  type="file"
                  className="input"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.webp"
                  style={{ padding: '8px' }}
                />
              </div>
            </div>
            {uploadError && (
              <div style={{ marginTop: '12px', padding: '10px 14px', background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '8px', color: '#ef4444', fontSize: '13px', fontWeight: 500 }}>
                ⚠️ {uploadError}
              </div>
            )}
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button className="btn btn-secondary" onClick={() => { setShowUpload(false); setUploadError(''); }}>{t('common.cancel', locale)}</button>
              <button className="btn btn-primary" onClick={handleUpload} disabled={uploading}>
                {uploading ? '⏳ Yuklanmoqda...' : `📤 ${t('common.upload', locale)}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editMaterial && (
        <div className="modal-overlay" onClick={() => setEditMaterial(null)}>
          <div className="modal-content" style={{ padding: '28px' }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontWeight: 700, marginBottom: '20px' }}>✏️ Materialni tahrirlash</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>Sarlavha</label>
                <input className="input" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>Tavsif</label>
                <textarea className="input" value={editDesc} onChange={(e) => setEditDesc(e.target.value)} rows={3} style={{ resize: 'vertical' }} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button className="btn btn-secondary" onClick={() => setEditMaterial(null)}>{t('common.cancel', locale)}</button>
              <button className="btn btn-primary" onClick={handleUpdate} disabled={saving}>
                {saving ? '⏳ Saqlanmoqda...' : '💾 Saqlash'}
              </button>
            </div>
          </div>
        </div>
      )}

      {materials.length === 0 ? (
        <div className="card" style={{ padding: '60px', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>📚</div>
          <p style={{ color: 'var(--text-muted)', fontSize: '16px' }}>{t('library.no.materials', locale)}</p>
        </div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
            {materials.map((mat) => (
              <div key={mat.id} className="card" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
                  <div style={{
                    width: '48px', height: '48px', borderRadius: '12px',
                    background: 'var(--bg)', display: 'flex', alignItems: 'center',
                    justifyContent: 'center', fontSize: '24px', flexShrink: 0,
                  }}>
                    {fileIcons[mat.fileType] || '📄'}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h3 style={{ fontWeight: 600, fontSize: '15px', marginBottom: '4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {mat.title}
                    </h3>
                    {mat.description && (
                      <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {mat.description}
                      </p>
                    )}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <span className="badge badge-primary" style={{ fontSize: '11px' }}>{mat.subject.name}</span>
                      <span className="badge" style={{ fontSize: '11px', background: 'var(--bg)', color: 'var(--text-muted)' }}>
                        {formatSize(mat.fileSize)}
                      </span>
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    📅 {formatDate(mat.createdAt, 'dd.MM.yyyy', locale)}
                  </span>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {isTeacher && (
                      <>
                        <button className="btn btn-sm btn-ghost" onClick={() => handleEdit(mat)} title="Tahrirlash">✏️</button>
                        <button className="btn btn-sm btn-ghost" onClick={() => handleDelete(mat.id)} title="O'chirish">🗑️</button>
                      </>
                    )}
                    <a href={mat.fileUrl} download className="btn btn-sm btn-secondary" style={{ textDecoration: 'none' }}>
                      📥 {t('library.download', locale)}
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginTop: '24px' }}>
              <button className="btn btn-sm btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                ← {t('common.previous', locale)}
              </button>
              <span style={{ padding: '6px 14px', fontSize: '14px', color: 'var(--text-secondary)' }}>
                {page} / {totalPages}
              </span>
              <button className="btn btn-sm btn-secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                {t('common.next', locale)} →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
