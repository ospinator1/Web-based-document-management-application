import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { documentApi } from '../api/documents';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { extractArray } from '../utils/extractArray';
import { Pagination } from '../components/Pagination';
import {
  DocumentIcon, SearchIcon, PlusIcon, FolderIcon,
  DownloadIcon, EyeIcon, CheckCircleIcon, XCircleIcon,
  ClockIcon, ArchiveIcon, BuildingIcon, UserIcon,
  CalendarIcon, FileTextIcon, UploadCloudIcon,
  ArrowLeftIcon
} from '../components/icons';
import '../App.css';

// ============================================================================
// ТИПЫ
// ============================================================================

interface Doc {
  id: number;
  title: string;
  description?: string;
  owner: number;
  owner_name: string;
  status: string;
  target_department?: number | null;
  target_department_name?: string;
  created_at?: string;
  original_filename?: string;
  file_size?: number;
}

interface Group {
  id: number;
  name: string;
}

// ============================================================================
// КОНСТАНТЫ
// ============================================================================

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  DRAFT: { label: 'Черновик', color: '#6b7280', bg: '#f3f4f6', icon: <FileTextIcon size={16} /> },
  PENDING: { label: 'На согласовании', color: '#d97706', bg: '#fef3c7', icon: <ClockIcon size={16} /> },
  APPROVED: { label: 'Утверждён', color: '#059669', bg: '#d1fae5', icon: <CheckCircleIcon size={16} /> },
  REJECTED: { label: 'Отклонён', color: '#dc2626', bg: '#fee2e2', icon: <XCircleIcon size={16} /> },
  ARCHIVED: { label: 'В архиве', color: '#6b7280', bg: '#f3f4f6', icon: <ArchiveIcon size={16} /> },
};

const normalizeStatus = (s?: string): string =>
  s === 'PENDING_APPROVAL' ? 'PENDING' : (s || 'DRAFT');

// Стили для полей ввода (явные, чтобы не зависеть от темы)
const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.6rem 0.9rem',
  borderRadius: 8,
  border: '1px solid #d1d5db',
  background: 'white',
  color: '#1f2937',
  fontSize: '0.9rem',
  outline: 'none',
  transition: 'border-color 0.2s',
};

const selectStyle: React.CSSProperties = {
  ...inputStyle,
  cursor: 'pointer',
};

// ============================================================================
// КОМПОНЕНТ
// ============================================================================

export const DocumentsPage: React.FC = () => {
  const { user } = useAuth();
  const [documents, setDocuments] = useState<Doc[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);

  // Форма создания
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [targetDept, setTargetDept] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Фильтры
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  // Пагинация
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const canCreate = !!user && ['DIRECTOR', 'DEPARTMENT_HEAD', 'USER'].includes(user.role);

  const fetchDocs = async () => {
    setLoading(true);
    try {
      const [docsRes, groupsRes] = await Promise.all([
        documentApi.getAll(),
        api.get('/groups/').catch(() => ({ data: [] })),
      ]);
      setDocuments(extractArray<Doc>(docsRes.data));
      setGroups(extractArray<Group>(groupsRes.data));
    } catch (err) {
      console.error('Ошибка загрузки документов:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDocs(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !file) {
      alert('Введите название и выберите файл');
      return;
    }
    setUploading(true);
    try {
      await documentApi.create(
        newTitle.trim(),
        newDesc,
        targetDept ? Number(targetDept) : null,
        file,
        null,
      );
      setNewTitle('');
      setNewDesc('');
      setTargetDept('');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setShowCreateForm(false);
      await fetchDocs();
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Ошибка при создании документа');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (id: number, filename: string) => {
    try {
      const blob = await documentApi.downloadFile(id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || `document_${id}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Ошибка при скачивании:', error);
      alert('Не удалось скачать файл. Возможно, у вас нет прав.');
    }
  };

  const debouncedSearch = useDebounce(searchTerm, 300);

  const filteredDocs = useMemo(() => {
    let res = documents;
    if (debouncedSearch) {
      const term = debouncedSearch.toLowerCase();
      res = res.filter((d: Doc) =>
        (d.title || '').toLowerCase().includes(term) ||
        (d.description || '').toLowerCase().includes(term) ||
        (d.owner_name || '').toLowerCase().includes(term)
      );
    }
    if (statusFilter) {
      res = res.filter((d: Doc) => normalizeStatus(d.status) === statusFilter);
    }
    if (deptFilter) {
      res = res.filter((d: Doc) => String(d.target_department ?? '') === deptFilter);
    }
    return res;
  }, [documents, debouncedSearch, statusFilter, deptFilter]);

  // Пагинация
  const totalPages = Math.ceil(filteredDocs.length / pageSize);
  const paginatedItems = filteredDocs.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setCurrentPage(1);
  };

  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('');
    setDeptFilter('');
    setCurrentPage(1);
  };

  // Статистика
  const stats = {
    total: documents.length,
    draft: documents.filter(d => normalizeStatus(d.status) === 'DRAFT').length,
    pending: documents.filter(d => normalizeStatus(d.status) === 'PENDING').length,
    approved: documents.filter(d => normalizeStatus(d.status) === 'APPROVED').length,
    rejected: documents.filter(d => normalizeStatus(d.status) === 'REJECTED').length,
  };

  return (
    <div className="container" style={{ maxWidth: '1400px', margin: '0 auto', padding: '2rem 1rem' }}>
      {/* ===== КНОПКА НАЗАД ===== */}
      <Link
        to="/dashboard"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
          marginBottom: '1rem',
          textDecoration: 'none',
          color: '#6b7280',
          fontSize: '0.9rem',
          fontWeight: 500,
          padding: '0.5rem 0.75rem',
          borderRadius: 8,
          border: '1px solid #e5e7eb',
          background: 'white',
          transition: 'all 0.2s',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.color = '#3b82f6';
          e.currentTarget.style.borderColor = '#3b82f6';
          e.currentTarget.style.background = '#f9fafb';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.color = '#6b7280';
          e.currentTarget.style.borderColor = '#e5e7eb';
          e.currentTarget.style.background = 'white';
        }}
      >
        <ArrowLeftIcon size={16} /> На главную
      </Link>

      {/* ===== ШАПКА ===== */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: '#1f2937' }}>
            Реестр документов
          </h1>
          <p style={{ margin: '0.5rem 0 0 0', color: '#6b7280' }}>
            Управление внутренними документами организации
          </p>
        </div>
        {canCreate && (
          <button
            className="btn btn-primary"
            onClick={() => setShowCreateForm(!showCreateForm)}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <PlusIcon size={18} />
            {showCreateForm ? 'Свернуть форму' : 'Новый документ'}
          </button>
        )}
      </div>

      {/* ===== ФОРМА СОЗДАНИЯ ===== */}
      {canCreate && showCreateForm && (
        <div className="card" style={{
          marginBottom: '1.5rem',
          borderLeft: '4px solid #3b82f6',
          background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
        }}>
          <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.1rem', color: '#0369a1', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <PlusIcon size={18} /> Создание нового документа
          </h3>
          <form onSubmit={handleCreate}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', color: '#6b7280', marginBottom: '0.25rem' }}>Название *</label>
                <input
                  placeholder="Введите название"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', color: '#6b7280', marginBottom: '0.25rem' }}>Описание</label>
                <input
                  placeholder="Краткое описание"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', color: '#6b7280', marginBottom: '0.25rem' }}>Отдел назначения</label>
                <select
                  value={targetDept}
                  onChange={(e) => setTargetDept(e.target.value)}
                  style={selectStyle}
                >
                  <option value="">Публичный (все отделы)</option>
                  {groups.map((g: Group) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', color: '#6b7280', marginBottom: '0.25rem' }}>Файл *</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  accept=".pdf,.docx,.doc,.txt"
                  style={{ ...inputStyle, padding: '0.4rem 0.6rem' }}
                />
              </div>
            </div>
            {file && (
              <div style={{
                padding: '0.75rem', background: 'white', borderRadius: 8,
                marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem',
                fontSize: '0.9rem', color: '#374151',
              }}>
                <FileTextIcon size={20} />
                <span style={{ flex: 1 }}>{file.name}</span>
                <span style={{ color: '#6b7280', fontSize: '0.8rem' }}>
                  {(file.size / 1024).toFixed(1)} КБ
                </span>
              </div>
            )}
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={uploading}
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              >
                <UploadCloudIcon size={16} />
                {uploading ? 'Загрузка...' : 'Создать документ'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowCreateForm(false)}
              >
                Отмена
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ===== СТАТИСТИКА ===== */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '1rem', marginBottom: '1.5rem',
      }}>
        {[
          { label: 'Всего', value: stats.total, color: '#3b82f6', icon: <FolderIcon size={24} /> },
          { label: 'Черновики', value: stats.draft, color: '#6b7280', icon: <FileTextIcon size={24} /> },
          { label: 'На согласовании', value: stats.pending, color: '#f59e0b', icon: <ClockIcon size={24} /> },
          { label: 'Утверждены', value: stats.approved, color: '#10b981', icon: <CheckCircleIcon size={24} /> },
          { label: 'Отклонены', value: stats.rejected, color: '#ef4444', icon: <XCircleIcon size={24} /> },
        ].map(s => (
          <div key={s.label} className="card" style={{
            padding: '1rem',
            borderLeft: `4px solid ${s.color}`,
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            transition: 'transform 0.2s',
            background: 'white',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; }}>
            <div style={{ color: s.color, opacity: 0.8 }}>{s.icon}</div>
            <div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#1f2937' }}>{s.value}</div>
              <div style={{ fontSize: '0.85rem', color: '#6b7280' }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ===== ФИЛЬТРЫ ===== */}
      <div className="card" style={{ marginBottom: '1.5rem', padding: '1rem', background: 'white' }}>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ flex: 2, minWidth: '220px', position: 'relative' }}>
            <div style={{
              position: 'absolute', left: '0.75rem', top: '50%',
              transform: 'translateY(-50%)', color: '#9ca3af',
              zIndex: 1,
            }}>
              <SearchIcon size={16} />
            </div>
            <input
              placeholder="Поиск по названию, описанию, автору..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ ...inputStyle, paddingLeft: '2.5rem' }}
            />
          </div>
          <select
            style={{ ...selectStyle, minWidth: '180px' }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">Все статусы</option>
            {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
              <option key={key} value={key}>{cfg.label}</option>
            ))}
          </select>
          <select
            style={{ ...selectStyle, minWidth: '180px' }}
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
          >
            <option value="">Все отделы</option>
            {groups.map((g: Group) => (
              <option key={g.id} value={String(g.id)}>{g.name}</option>
            ))}
          </select>
          <button
            className="btn btn-secondary"
            onClick={resetFilters}
            style={{ background: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db' }}
          >
            Сбросить
          </button>
          <span className="badge badge-user" style={{ marginLeft: 'auto', background: '#f3f4f6', color: '#374151' }}>
            Найдено: {filteredDocs.length} из {documents.length}
          </span>
        </div>
      </div>

      {/* ===== СПИСОК ДОКУМЕНТОВ ===== */}
      {loading ? (
        <div style={{ display: 'grid', gap: '1rem' }}>
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="card" style={{
              padding: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '1rem',
              animation: 'pulse 1.5s ease-in-out infinite',
              background: 'white',
            }}>
              <div style={{
                width: 48, height: 48, borderRadius: 8,
                background: '#e5e7eb',
              }} />
              <div style={{ flex: 1 }}>
                <div style={{ height: 20, background: '#e5e7eb', borderRadius: 4, marginBottom: 8, width: '60%' }} />
                <div style={{ height: 14, background: '#e5e7eb', borderRadius: 4, width: '40%' }} />
              </div>
              <div style={{
                width: 80, height: 28, borderRadius: 14,
                background: '#e5e7eb',
              }} />
            </div>
          ))}
        </div>
      ) : filteredDocs.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem', color: '#6b7280', background: 'white' }}>
          <DocumentIcon size={48} />
          <p style={{ marginTop: '1rem', fontSize: '1.1rem' }}>
            {documents.length === 0 ? 'Документы ещё не созданы' : 'По заданным фильтрам ничего не найдено'}
          </p>
          {documents.length === 0 && canCreate && (
            <button
              className="btn btn-primary"
              onClick={() => setShowCreateForm(true)}
              style={{ marginTop: '1rem' }}
            >
              <PlusIcon size={16} /> Создать первый документ
            </button>
          )}
        </div>
      ) : (
        <>
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {paginatedItems.map((doc: Doc, idx: number) => {
              const cfg = STATUS_CONFIG[normalizeStatus(doc.status)] || STATUS_CONFIG.DRAFT;
              return (
                <Link
                  key={doc.id}
                  to={`/documents/${doc.id}`}
                  style={{ textDecoration: 'none', color: 'inherit' }}
                >
                  <div className="card" style={{
                    padding: '1.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '1rem',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    borderLeft: `4px solid ${cfg.color}`,
                    cursor: 'pointer',
                    animation: `fadeIn 0.3s ease-out ${idx * 0.05}s both`,
                    background: 'white',
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.transform = 'translateX(4px)';
                    e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.12)';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.transform = 'translateX(0)';
                    e.currentTarget.style.boxShadow = 'none';
                  }}>
                    {/* Иконка статуса */}
                    <div style={{
                      width: 48, height: 48, borderRadius: 8,
                      background: cfg.bg, color: cfg.color,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0,
                    }}>
                      {cfg.icon}
                    </div>

                    {/* Основная информация */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontWeight: 600, fontSize: '1rem', marginBottom: '0.25rem',
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        color: '#1f2937',
                      }}>
                        {doc.title}
                      </div>
                      <div style={{
                        fontSize: '0.85rem', color: '#6b7280',
                        display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center',
                      }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <UserIcon size={14} /> {doc.owner_name || 'Неизвестно'}
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <BuildingIcon size={14} /> {doc.target_department_name || 'Публичный'}
                        </span>
                        {doc.created_at && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <CalendarIcon size={14} /> {new Date(doc.created_at).toLocaleDateString('ru-RU')}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Бейдж статуса */}
                    <span style={{
                      display: 'flex', alignItems: 'center', gap: '0.4rem',
                      padding: '0.4rem 0.8rem', borderRadius: 20,
                      background: cfg.bg, color: cfg.color,
                      fontSize: '0.8rem', fontWeight: 600, whiteSpace: 'nowrap',
                    }}>
                      {cfg.label}
                    </span>

                    {/* Кнопки действий */}
                    <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}
                      onClick={e => e.preventDefault()}>
                      <Link
                        to={`/documents/${doc.id}`}
                        className="btn btn-primary"
                        style={{ fontSize: '0.85rem', padding: '0.4rem 0.8rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                      >
                        <EyeIcon size={14} /> Открыть
                      </Link>
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          handleDownload(doc.id, doc.original_filename || doc.title);
                        }}
                        className="btn btn-secondary"
                        style={{ fontSize: '0.85rem', padding: '0.4rem 0.8rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                      >
                        <DownloadIcon size={14} /> Скачать
                      </button>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Пагинация */}
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filteredDocs.length}
            pageSize={pageSize}
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
          />
        </>
      )}

      {/* CSS анимации */}
      <style>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes pulse {
          0%, 100% {
            opacity: 1;
          }
          50% {
            opacity: 0.5;
          }
        }
      `}</style>
    </div>
  );
};