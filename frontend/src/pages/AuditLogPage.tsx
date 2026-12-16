import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { auditApi, type AuditLog } from '../api/audit';
import { useAuth } from '../auth/AuthContext';
import {
  ArrowLeftIcon, SearchIcon, FilterIcon, CalendarIcon,
  UserIcon, FileTextIcon, CheckCircleIcon, XCircleIcon,
  ClockIcon, SendIcon, DownloadIcon, EditIcon, PlusIcon,
  TrashIcon, ArchiveIcon, UsersIcon, BellIcon, TrendingUpIcon
} from '../components/icons';
import '../App.css';

// ============================================================================
// СЛОВАРИ ПЕРЕВОДОВ
// ============================================================================

const ACTION_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  CREATE: { label: 'Создание', color: '#3b82f6', bg: '#dbeafe', icon: <PlusIcon size={14} /> },
  UPDATE: { label: 'Редактирование', color: '#8b5cf6', bg: '#ede9fe', icon: <EditIcon size={14} /> },
  DELETE: { label: 'Удаление', color: '#dc2626', bg: '#fee2e2', icon: <TrashIcon size={14} /> },
  CHANGE_STATUS: { label: 'Смена статуса', color: '#f59e0b', bg: '#fef3c7', icon: <ClockIcon size={14} /> },
  SUBMIT_FOR_APPROVAL: { label: 'Отправка на согласование', color: '#3b82f6', bg: '#dbeafe', icon: <SendIcon size={14} /> },
  APPROVE: { label: 'Утверждение', color: '#10b981', bg: '#d1fae5', icon: <CheckCircleIcon size={14} /> },
  REJECT: { label: 'Отклонение', color: '#dc2626', bg: '#fee2e2', icon: <XCircleIcon size={14} /> },
  ARCHIVE: { label: 'Архивирование', color: '#6b7280', bg: '#f3f4f6', icon: <ArchiveIcon size={14} /> },
  ASSIGN_EXECUTORS: { label: 'Назначение исполнителей', color: '#8b5cf6', bg: '#ede9fe', icon: <UsersIcon size={14} /> },
  DOWNLOAD: { label: 'Скачивание', color: '#06b6d4', bg: '#cffafe', icon: <DownloadIcon size={14} /> },
  CREATE_TASK: { label: 'Создание задачи', color: '#3b82f6', bg: '#dbeafe', icon: <PlusIcon size={14} /> },
  UPDATE_TASK: { label: 'Обновление задачи', color: '#8b5cf6', bg: '#ede9fe', icon: <EditIcon size={14} /> },
  ACKNOWLEDGE_TASK: { label: 'Ознакомление с задачей', color: '#10b981', bg: '#d1fae5', icon: <CheckCircleIcon size={14} /> },
  START_TASK: { label: 'Начало работы', color: '#f59e0b', bg: '#fef3c7', icon: <ClockIcon size={14} /> },
  SUBMIT_TASK_RESULT: { label: 'Отправка на проверку', color: '#3b82f6', bg: '#dbeafe', icon: <SendIcon size={14} /> },
  ACCEPT_TASK_RESULT: { label: 'Принятие результата', color: '#10b981', bg: '#d1fae5', icon: <CheckCircleIcon size={14} /> },
  RETURN_TASK: { label: 'Возврат задачи', color: '#ef4444', bg: '#fee2e2', icon: <XCircleIcon size={14} /> },
  COMPLETE_TASK: { label: 'Завершение задачи', color: '#10b981', bg: '#d1fae5', icon: <CheckCircleIcon size={14} /> },
};

const OBJECT_CONFIG: Record<string, { label: string; icon: React.ReactNode }> = {
  Document: { label: 'Документ', icon: <FileTextIcon size={14} /> },
  Task: { label: 'Задача', icon: <CheckCircleIcon size={14} /> },
  User: { label: 'Пользователь', icon: <UserIcon size={14} /> },
  Notification: { label: 'Уведомление', icon: <BellIcon size={14} /> },
  ApprovalRoute: { label: 'Маршрут согласования', icon: <SendIcon size={14} /> },
};

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Черновик',
  PENDING: 'Согласование',
  PENDING_APPROVAL: 'Согласование',
  APPROVED: 'Утверждён',
  REJECTED: 'Отклонён',
  ARCHIVED: 'В архиве',
  IN_PROGRESS: 'В работе',
  REVIEW: 'На проверке',
  COMPLETED: 'Завершена',
  RETURNED: 'Возвращена',
};

// ============================================================================
// ВСПОМОГАТЕЛЬНЫЕ КОМПОНЕНТЫ
// ============================================================================

const DetailsCell: React.FC<{ details: any }> = ({ details }) => {
  if (!details) return <span style={{ color: '#9ca3af' }}>—</span>;

  let obj: any = details;
  if (typeof details === 'string') {
    try { obj = JSON.parse(details); } catch { return <span>{details}</span>; }
  }

  if (obj === null || obj === undefined) return <span style={{ color: '#9ca3af' }}>—</span>;
  if (typeof obj !== 'object') return <span>{String(obj)}</span>;
  if (Array.isArray(obj)) {
    if (obj.length === 0) return <span style={{ color: '#9ca3af' }}>—</span>;
    return <span>{obj.map(v => String(v)).join(', ')}</span>;
  }

  const values = Object.values(obj)
    .map(v => {
      if (v === null || v === undefined) return '';
      if (Array.isArray(v)) return v.map(x => String(x)).join(', ');
      const str = String(v);
      return STATUS_LABELS[str] || str;
    })
    .filter(Boolean);

  if (values.length === 0) return <span style={{ color: '#9ca3af' }}>—</span>;
  return <span>{values.join(' · ')}</span>;
};

const formatDate = (dateStr: string) => {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const time = date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

  if (diffDays === 0) return `Сегодня, ${time}`;
  if (diffDays === 1) return `Вчера, ${time}`;
  if (diffDays < 7) return `${diffDays} дн. назад, ${time}`;
  return `${date.toLocaleDateString('ru-RU')}, ${time}`;
};

const getInitials = (name: string) => {
  const parts = name.split(' ');
  return (parts[0]?.[0] || '').toUpperCase() + (parts[1]?.[0] || '').toUpperCase();
};

// ============================================================================
// ОСНОВНОЙ КОМПОНЕНТ
// ============================================================================

export const AuditLogPage: React.FC = () => {
  const { user } = useAuth();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    action: '',
    object_type: '',
    user_id: '',
    date_from: '',
    date_to: '',
  });
  const [showFilters, setShowFilters] = useState(false);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (filters.action) params.action = filters.action;
      if (filters.object_type) params.object_type = filters.object_type;
      if (filters.user_id) params.user_id = filters.user_id;
      if (filters.date_from) params.date_from = filters.date_from;
      if (filters.date_to) params.date_to = filters.date_to;

      const res = await auditApi.getAll(params);
      const rawData = res.data as any;
      let data: AuditLog[] = [];

      if (Array.isArray(rawData)) {
        data = rawData;
      } else if (rawData?.results && Array.isArray(rawData.results)) {
        data = rawData.results;
      } else if (rawData?.data && Array.isArray(rawData.data)) {
        data = rawData.data;
      }

      setLogs(data);
    } catch (e) {
      console.error('Ошибка загрузки журнала:', e);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    if (user?.role === 'DIRECTOR') {
      fetchLogs();
    } else {
      setLoading(false);
    }
  }, [user?.role, fetchLogs]);

  if (!user) {
    return (
      <div className="container" style={{ padding: '3rem', textAlign: 'center', color: '#6b7280' }}>
        Загрузка профиля...
      </div>
    );
  }

  if (user.role !== 'DIRECTOR') {
    return (
      <div className="container" style={{ padding: '3rem', textAlign: 'center' }}>
        <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🔒</div>
        <h2 style={{ color: '#1f2937', marginBottom: '0.5rem' }}>Доступ запрещён</h2>
        <p style={{ color: '#6b7280', marginBottom: '1.5rem' }}>
          Журнал действий доступен только директору.
        </p>
        <Link to="/dashboard" className="btn btn-primary">
          <ArrowLeftIcon size={16} /> На главную
        </Link>
      </div>
    );
  }

  const handleFilterChange = (key: string, value: string) => {
    setFilters(p => ({ ...p, [key]: value }));
  };

  const resetFilters = () => {
    setFilters({ action: '', object_type: '', user_id: '', date_from: '', date_to: '' });
  };

  // Статистика по действиям
  const stats = {
    total: logs.length,
    approves: logs.filter(l => l.action === 'APPROVE').length,
    rejects: logs.filter(l => l.action === 'REJECT').length,
    creates: logs.filter(l => l.action === 'CREATE').length,
  };

  // Группировка по дате
  const grouped = logs.reduce((acc, log) => {
    const date = new Date(log.created_at).toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const dateLabel = date.charAt(0).toUpperCase() + date.slice(1);
    if (!acc[dateLabel]) acc[dateLabel] = [];
    acc[dateLabel].push(log);
    return acc;
  }, {} as Record<string, AuditLog[]>);

  return (
    <div className="container" style={{ maxWidth: '1200px', margin: '0 auto', padding: '2rem 1rem' }}>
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
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '2rem',
        padding: '1.5rem',
        background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
        borderRadius: 12,
        color: 'white',
      }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700 }}>
            Журнал действий
          </h1>
          <p style={{ margin: '0.5rem 0 0 0', opacity: 0.9 }}>
            История всех действий пользователей в системе
          </p>
        </div>
        <button
          className="btn"
          onClick={() => setShowFilters(!showFilters)}
          style={{
            background: 'rgba(255,255,255,0.2)',
            color: 'white',
            border: '1px solid rgba(255,255,255,0.3)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <FilterIcon size={16} />
          {showFilters ? 'Скрыть фильтры' : 'Показать фильтры'}
        </button>
      </div>

      {/* ===== СТАТИСТИКА ===== */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '1rem',
        marginBottom: '1.5rem',
      }}>
        {[
          { label: 'Всего записей', value: stats.total, color: '#3b82f6', icon: <TrendingUpIcon size={24} /> },
          { label: 'Утверждения', value: stats.approves, color: '#10b981', icon: <CheckCircleIcon size={24} /> },
          { label: 'Отклонения', value: stats.rejects, color: '#ef4444', icon: <XCircleIcon size={24} /> },
          { label: 'Создания', value: stats.creates, color: '#8b5cf6', icon: <PlusIcon size={24} /> },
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
      {showFilters && (
        <div className="card" style={{
          marginBottom: '1.5rem',
          padding: '1.5rem',
          background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
          borderLeft: '4px solid #3b82f6',
        }}>
          <h3 style={{
            margin: '0 0 1rem 0',
            fontSize: '1.1rem',
            color: '#0369a1',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}>
            <FilterIcon size={18} /> Фильтры
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: '#6b7280', marginBottom: '0.25rem' }}>
                Действие
              </label>
              <select
                className="form-input"
                value={filters.action}
                onChange={(e) => handleFilterChange('action', e.target.value)}
                style={{ width: '100%' }}
              >
                <option value="">Все действия</option>
                {Object.entries(ACTION_CONFIG).map(([key, cfg]) => (
                  <option key={key} value={key}>{cfg.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: '#6b7280', marginBottom: '0.25rem' }}>
                Тип объекта
              </label>
              <select
                className="form-input"
                value={filters.object_type}
                onChange={(e) => handleFilterChange('object_type', e.target.value)}
                style={{ width: '100%' }}
              >
                <option value="">Все объекты</option>
                {Object.entries(OBJECT_CONFIG).map(([key, cfg]) => (
                  <option key={key} value={key}>{cfg.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: '#6b7280', marginBottom: '0.25rem' }}>
                ID пользователя
              </label>
              <input
                className="form-input"
                placeholder="Например: 1"
                value={filters.user_id}
                onChange={(e) => handleFilterChange('user_id', e.target.value)}
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: '#6b7280', marginBottom: '0.25rem' }}>
                С даты
              </label>
              <input
                className="form-input"
                type="date"
                value={filters.date_from}
                onChange={(e) => handleFilterChange('date_from', e.target.value)}
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: '#6b7280', marginBottom: '0.25rem' }}>
                По дату
              </label>
              <input
                className="form-input"
                type="date"
                value={filters.date_to}
                onChange={(e) => handleFilterChange('date_to', e.target.value)}
                style={{ width: '100%' }}
              />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end' }}>
              <button
                className="btn btn-primary"
                onClick={fetchLogs}
                style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
              >
                <SearchIcon size={16} /> Применить
              </button>
              <button
                className="btn btn-secondary"
                onClick={resetFilters}
                style={{ background: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db' }}
              >
                Сбросить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== ЛЕНТА ДЕЙСТВИЙ ===== */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#6b7280' }}>
          Загрузка...
        </div>
      ) : logs.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem', color: '#6b7280', background: 'white' }}>
          <TrendingUpIcon size={48} />
          <p style={{ marginTop: '1rem', fontSize: '1.1rem' }}>
            Записей не найдено
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {Object.entries(grouped).map(([dateLabel, dateLogs]) => (
            <div key={dateLabel}>
              <h3 style={{
                fontSize: '0.9rem',
                color: '#6b7280',
                marginBottom: '0.75rem',
                fontWeight: 600,
                textTransform: 'capitalize',
              }}>
                {dateLabel}
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {dateLogs.map((log, idx) => {
                  const actionCfg = ACTION_CONFIG[log.action] || {
                    label: log.action,
                    color: '#6b7280',
                    bg: '#f3f4f6',
                    icon: <FileTextIcon size={14} />,
                  };
                  const objectCfg = OBJECT_CONFIG[log.object_type] || {
                    label: log.object_type,
                    icon: <FileTextIcon size={14} />,
                  };

                  return (
                    <div
                      key={log.id}
                      className="card"
                      style={{
                        padding: '1rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '1rem',
                        background: 'white',
                        transition: 'all 0.2s',
                        animation: `fadeIn 0.3s ease-out ${idx * 0.02}s both`,
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.08)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.boxShadow = 'none';
                      }}
                    >
                      {/* Аватар пользователя */}
                      <div style={{
                        width: 44,
                        height: 44,
                        borderRadius: '50%',
                        background: '#f3f4f6',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.9rem',
                        fontWeight: 600,
                        color: '#6b7280',
                        flexShrink: 0,
                      }}>
                        {log.user_name ? getInitials(log.user_name) : '?'}
                      </div>

                      {/* Основная информация */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{
                          fontWeight: 600,
                          fontSize: '0.95rem',
                          color: '#1f2937',
                          marginBottom: '0.25rem',
                        }}>
                          {log.user_name || `Пользователь #${log.user}`}
                        </div>
                        <div style={{
                          fontSize: '0.85rem',
                          color: '#6b7280',
                          display: 'flex',
                          gap: '0.5rem',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                        }}>
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0.2rem 0.5rem',
                            borderRadius: 12,
                            background: actionCfg.bg,
                            color: actionCfg.color,
                            fontSize: '0.75rem',
                            fontWeight: 600,
                          }}>
                            {actionCfg.icon}
                            {actionCfg.label}
                          </span>
                          <span style={{ color: '#d1d5db' }}>•</span>
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            color: '#6b7280',
                            fontSize: '0.8rem',
                          }}>
                            {objectCfg.icon}
                            {objectCfg.label}
                          </span>
                          {log.object_id && (
                            <>
                              <span style={{ color: '#d1d5db' }}>•</span>
                              <span style={{ fontSize: '0.8rem', color: '#9ca3af' }}>
                                ID: {log.object_id}
                              </span>
                            </>
                          )}
                        </div>
                        {/* Детали */}
                        {log.details && (
                          <div style={{
                            fontSize: '0.8rem',
                            color: '#9ca3af',
                            marginTop: '0.25rem',
                            fontStyle: 'italic',
                          }}>
                            <DetailsCell details={log.details} />
                          </div>
                        )}
                      </div>

                      {/* Время */}
                      <div style={{
                        fontSize: '0.8rem',
                        color: '#9ca3af',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                      }}>
                        {formatDate(log.created_at)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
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