import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { taskApi, type Task } from '../api/notifications';
import {
  ArrowLeftIcon, CheckCircleIcon, ClockIcon, FileTextIcon,
  AlertCircleIcon, EyeIcon, BriefcaseIcon
} from '../components/icons';
import '../App.css';

// ============================================================================
// КОНФИГУРАЦИЯ СТАТУСОВ (только для отображения)
// ============================================================================

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  PENDING: {
    label: 'Ожидает',
    color: '#f59e0b',
    bg: '#fef3c7',
    icon: <ClockIcon size={14} />,
  },
  ACKNOWLEDGED: {
    label: 'Ознакомился',
    color: '#3b82f6',
    bg: '#dbeafe',
    icon: <EyeIcon size={14} />,
  },
  IN_PROGRESS: {
    label: 'В работе',
    color: '#8b5cf6',
    bg: '#ede9fe',
    icon: <BriefcaseIcon size={14} />,
  },
  COMPLETED: {
    label: 'Выполнено',
    color: '#10b981',
    bg: '#d1fae5',
    icon: <CheckCircleIcon size={14} />,
  },
  RETURNED: {
    label: 'Возвращена',
    color: '#ef4444',
    bg: '#fee2e2',
    icon: <AlertCircleIcon size={14} />,
  },
};

// ============================================================================
// КОМПОНЕНТ
// ============================================================================

export const MyTasksPage: React.FC = () => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<Record<number, boolean>>({});

  const fetchTasks = async () => {
    try {
      const res = await taskApi.getMyTasks();
      setTasks(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Ошибка загрузки задач:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchTasks(); }, []);

  const handleAcknowledge = async (id: number) => {
    setActionLoading(p => ({ ...p, [id]: true }));
    try {
      await taskApi.acknowledge(id);
      await fetchTasks();
    } catch (e) {
      alert('Ошибка');
    } finally {
      setActionLoading(p => ({ ...p, [id]: false }));
    }
  };

  const handleComplete = async (id: number) => {
    if (!confirm('Отметить задачу как выполненную?')) return;
    setActionLoading(p => ({ ...p, [id]: true }));
    try {
      await taskApi.complete(id);
      await fetchTasks();
    } catch (e) {
      alert('Ошибка');
    } finally {
      setActionLoading(p => ({ ...p, [id]: false }));
    }
  };

  const getStatusBadge = (task: Task) => {
    if (task.status === 'COMPLETED') return <span className="badge badge-success">Выполнено</span>;
    if (task.is_overdue) return <span className="badge badge-danger">Просрочено</span>;
    if (task.status === 'ACKNOWLEDGED') return <span className="badge badge-head">Ознакомился</span>;
    if (task.status === 'IN_PROGRESS') return <span className="badge badge-head">В работе</span>;
    return <span className="badge badge-user">Ожидает</span>;
  };

  // Умное форматирование срока (только для отображения)
  const formatDueDate = (dateStr?: string | null): { text: string; color: string; urgent: boolean } => {
    if (!dateStr) return { text: 'Без срока', color: '#9ca3af', urgent: false };
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = date.getTime() - now.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return { text: `Просрочено на ${Math.abs(diffDays)} дн.`, color: '#ef4444', urgent: true };
    if (diffDays === 0) return { text: 'Сегодня', color: '#f59e0b', urgent: true };
    if (diffDays === 1) return { text: 'Завтра', color: '#f59e0b', urgent: true };
    if (diffDays <= 3) return { text: `Через ${diffDays} дн.`, color: '#f59e0b', urgent: false };
    return { text: date.toLocaleDateString('ru-RU'), color: '#6b7280', urgent: false };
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
        background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
        borderRadius: 12,
        color: 'white',
        position: 'relative',
        overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          background: 'radial-gradient(circle at 80% 50%, rgba(255,255,255,0.15) 0%, transparent 50%)',
        }} />
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700 }}>
              Мои задачи
            </h1>
            <p style={{ margin: '0.5rem 0 0 0', opacity: 0.9 }}>
              Управление вашими задачами и поручениями
            </p>
          </div>
          <div style={{
            width: 64, height: 64, borderRadius: '50%',
            background: 'rgba(255,255,255,0.2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <CheckCircleIcon size={32} />
          </div>
        </div>
      </div>

      {/* ===== СПИСОК ЗАДАЧ ===== */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#6b7280' }}>
          Загрузка...
        </div>
      ) : tasks.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem', color: '#6b7280', background: 'white' }}>
          <BriefcaseIcon size={48} />
          <p style={{ marginTop: '1rem', fontSize: '1.1rem' }}>
            Нет активных задач
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '0.75rem' }}>
          {tasks.map((t, idx) => {
            const statusCfg = STATUS_CONFIG[t.status] || STATUS_CONFIG.PENDING;
            const dueInfo = formatDueDate(t.due_date);
            const isCompleted = t.status === 'COMPLETED';

            return (
              <div
                key={t.id}
                className="card"
                style={{
                  padding: '1.25rem',
                  background: 'white',
                  borderLeft: `4px solid ${statusCfg.color}`,
                  opacity: isCompleted ? 0.7 : 1,
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  animation: `fadeIn 0.3s ease-out ${idx * 0.03}s both`,
                }}
                onMouseEnter={(e) => {
                  if (!isCompleted) {
                    e.currentTarget.style.transform = 'translateX(4px)';
                    e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.12)';
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateX(0)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                  {/* Иконка статуса */}
                  <div style={{
                    width: 48, height: 48, borderRadius: 8,
                    background: statusCfg.bg, color: statusCfg.color,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    flexShrink: 0,
                  }}>
                    {statusCfg.icon}
                  </div>

                  {/* Основная информация */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{
                      fontWeight: 600,
                      fontSize: '1rem',
                      color: '#1f2937',
                      marginBottom: '0.35rem',
                    }}>
                      {t.title}
                    </div>
                    {t.description && (
                      <div style={{
                        fontSize: '0.85rem',
                        color: '#6b7280',
                        marginBottom: '0.5rem',
                        lineHeight: 1.4,
                      }}>
                        {t.description}
                      </div>
                    )}
                    <div style={{
                      fontSize: '0.8rem',
                      color: '#6b7280',
                      display: 'flex',
                      gap: '1rem',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                    }}>
                      {/* Срок */}
                      <span style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        color: dueInfo.urgent ? dueInfo.color : '#6b7280',
                        fontWeight: dueInfo.urgent ? 600 : 400,
                      }}>
                        <ClockIcon size={14} /> {dueInfo.text}
                      </span>
                      {/* Связанный документ */}
                      {t.document && (
                        <Link
                          to={`/documents/${t.document}`}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            color: '#3b82f6',
                            textDecoration: 'none',
                            fontWeight: 500,
                          }}
                        >
                          <FileTextIcon size={14} /> Открыть документ
                        </Link>
                      )}
                    </div>
                  </div>

                  {/* Бейдж статуса */}
                  <span style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    padding: '0.35rem 0.7rem',
                    borderRadius: 20,
                    background: statusCfg.bg,
                    color: statusCfg.color,
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}>
                    {statusCfg.icon}
                    {statusCfg.label}
                  </span>

                  {/* Кнопки действий */}
                  <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
                    {t.status === 'PENDING' && (
                      <button
                        className="btn btn-primary"
                        onClick={() => handleAcknowledge(t.id)}
                        disabled={actionLoading[t.id]}
                        style={{
                          fontSize: '0.85rem',
                          padding: '0.4rem 0.8rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                        }}
                      >
                        <EyeIcon size={14} />
                        {actionLoading[t.id] ? '...' : 'Ознакомился'}
                      </button>
                    )}
                    {t.status !== 'COMPLETED' && (
                      <button
                        className="btn"
                        onClick={() => handleComplete(t.id)}
                        disabled={actionLoading[t.id]}
                        style={{
                          fontSize: '0.85rem',
                          padding: '0.4rem 0.8rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          background: '#10b981',
                          color: 'white',
                          border: 'none',
                        }}
                      >
                        <CheckCircleIcon size={14} />
                        {actionLoading[t.id] ? '...' : 'Выполнено'}
                      </button>
                    )}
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