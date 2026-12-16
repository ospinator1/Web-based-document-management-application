import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import {
  ArrowLeftIcon, DownloadIcon, EyeIcon, FileTextIcon,
  CheckCircleIcon, XCircleIcon, ArchiveIcon, SearchIcon,
  CalendarIcon, UserIcon, BuildingIcon, HashIcon
} from '../components/icons';
import '../App.css';

// ============================================================================
// ТИПЫ
// ============================================================================

interface Doc {
  id: number;
  title: string;
  owner_name: string;
  target_department_name?: string | null;
  status: string;
  created_at?: string;
  original_filename?: string;
  registration_number?: string;
  description?: string;
}

// ============================================================================
// КОНСТАНТЫ
// ============================================================================

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; gradient: string; icon: React.ReactNode }> = {
  APPROVED: {
    label: 'Утверждён',
    color: '#059669',
    bg: '#d1fae5',
    gradient: 'linear-gradient(135deg, #34d399 0%, #059669 100%)',
    icon: <CheckCircleIcon size={16} />,
  },
  REJECTED: {
    label: 'Отклонён',
    color: '#dc2626',
    bg: '#fee2e2',
    gradient: 'linear-gradient(135deg, #f87171 0%, #dc2626 100%)',
    icon: <XCircleIcon size={16} />,
  },
};

// ============================================================================
// КОМПОНЕНТ
// ============================================================================

export const ArchivePage: React.FC = () => {
  const { user } = useAuth();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    api.get<Doc[]>('/documents/archived/')
      .then(res => setDocs(Array.isArray(res.data) ? res.data : []))
      .catch(err => console.error('Ошибка загрузки архива:', err))
      .finally(() => setLoading(false));
  }, []);

  const handleDownload = async (id: number, filename: string) => {
    try {
      const res = await api.get(`/documents/${id}/download/`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || `doc_${id}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch {
      alert('Ошибка скачивания');
    }
  };

  const filteredDocs = useMemo(() => {
    let res = docs;
    if (search) {
      const term = search.toLowerCase();
      res = res.filter(d =>
        (d.title || '').toLowerCase().includes(term) ||
        (d.owner_name || '').toLowerCase().includes(term) ||
        (d.registration_number || '').toLowerCase().includes(term)
      );
    }
    if (statusFilter) {
      res = res.filter(d => d.status === statusFilter);
    }
    return res;
  }, [docs, search, statusFilter]);

  const stats = {
    total: docs.length,
    approved: docs.filter(d => d.status === 'APPROVED').length,
    rejected: docs.filter(d => d.status === 'REJECTED').length,
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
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
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.color = '#6b7280';
          e.currentTarget.style.borderColor = '#e5e7eb';
        }}
      >
        <ArrowLeftIcon size={16} /> На главную
      </Link>

      {/* ===== ШАПКА ===== */}
      <div style={{
        marginBottom: '2rem',
        padding: '2rem',
        background: 'linear-gradient(135deg, #64748b 0%, #475569 100%)',
        borderRadius: 12,
        color: 'white',
        position: 'relative',
        overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          background: 'radial-gradient(circle at 80% 50%, rgba(255,255,255,0.1) 0%, transparent 50%)',
        }} />
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700 }}>
              Архив документов
            </h1>
            <p style={{ margin: '0.5rem 0 0 0', opacity: 0.9 }}>
              Утверждённые и отклонённые документы организации
            </p>
          </div>
          <div style={{
            width: 64, height: 64, borderRadius: '50%',
            background: 'rgba(255,255,255,0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <ArchiveIcon size={32} />
          </div>
        </div>
      </div>

      {/* ===== СТАТИСТИКА ===== */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '1rem',
        marginBottom: '1.5rem',
      }}>
        {[
          { label: 'Всего в архиве', value: stats.total, color: '#64748b', icon: <ArchiveIcon size={24} /> },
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
              placeholder="Поиск по названию, автору, рег. номеру..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: '100%',
                padding: '0.6rem 0.9rem 0.6rem 2.5rem',
                borderRadius: 8,
                border: '1px solid #d1d5db',
                background: 'white',
                color: '#1f2937',
                fontSize: '0.9rem',
                outline: 'none',
              }}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{
              minWidth: '180px',
              padding: '0.6rem 0.9rem',
              borderRadius: 8,
              border: '1px solid #d1d5db',
              background: 'white',
              color: '#1f2937',
              fontSize: '0.9rem',
              cursor: 'pointer',
              outline: 'none',
            }}
          >
            <option value="">Все статусы</option>
            {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
              <option key={key} value={key}>{cfg.label}</option>
            ))}
          </select>
          <button
            className="btn btn-secondary"
            onClick={() => { setSearch(''); setStatusFilter(''); }}
            style={{ background: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db' }}
          >
            Сбросить
          </button>
          <span className="badge badge-user" style={{ marginLeft: 'auto', background: '#f3f4f6', color: '#374151' }}>
            Найдено: {filteredDocs.length} из {docs.length}
          </span>
        </div>
      </div>

      {/* ===== СПИСОК ДОКУМЕНТОВ ===== */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#6b7280' }}>
          Загрузка...
        </div>
      ) : filteredDocs.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem', color: '#6b7280', background: 'white' }}>
          <ArchiveIcon size={48} />
          <p style={{ marginTop: '1rem', fontSize: '1.1rem' }}>
            {docs.length === 0 ? 'Архив пуст' : 'По заданным фильтрам ничего не найдено'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '0.75rem' }}>
          {filteredDocs.map((doc, idx) => {
            const cfg = STATUS_CONFIG[doc.status] || STATUS_CONFIG.APPROVED;
            return (
              <div
                key={doc.id}
                className="card"
                style={{
                  padding: '1.25rem',
                  background: 'white',
                  borderLeft: `4px solid ${cfg.color}`,
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  animation: `fadeIn 0.3s ease-out ${idx * 0.03}s both`,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateX(4px)';
                  e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.12)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateX(0)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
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
                      fontWeight: 600,
                      fontSize: '1rem',
                      color: '#1f2937',
                      marginBottom: '0.25rem',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}>
                      {doc.title}
                    </div>
                    <div style={{
                      fontSize: '0.85rem',
                      color: '#6b7280',
                      display: 'flex',
                      gap: '1rem',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                    }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <UserIcon size={14} /> {doc.owner_name || '—'}
                      </span>
                      {doc.target_department_name && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <BuildingIcon size={14} /> {doc.target_department_name}
                        </span>
                      )}
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <CalendarIcon size={14} /> {formatDate(doc.created_at)}
                      </span>
                      {doc.registration_number && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <HashIcon size={14} /> {doc.registration_number}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Бейдж статуса */}
                  <span style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.4rem 0.8rem',
                    borderRadius: 20,
                    background: cfg.bg,
                    color: cfg.color,
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}>
                    {cfg.label}
                  </span>

                  {/* Кнопки действий */}
                  <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
                    <Link
                      to={`/documents/${doc.id}`}
                      className="btn btn-primary"
                      style={{
                        fontSize: '0.85rem',
                        padding: '0.4rem 0.8rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                      }}
                    >
                      <EyeIcon size={14} /> Открыть
                    </Link>
                    <button
                      onClick={() => handleDownload(doc.id, doc.original_filename || doc.title)}
                      className="btn btn-secondary"
                      style={{
                        fontSize: '0.85rem',
                        padding: '0.4rem 0.8rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        background: '#f3f4f6',
                        color: '#374151',
                        border: '1px solid #d1d5db',
                      }}
                    >
                      <DownloadIcon size={14} /> Скачать
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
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
      `}</style>
    </div>
  );
};