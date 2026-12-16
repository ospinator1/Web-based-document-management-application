import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import {
  DocumentIcon, CheckCircleIcon, BellIcon, PlusIcon,
  ClockIcon, AlertCircleIcon, FolderIcon
} from '../components/icons';
import '../App.css';

// ============================================================================
// КОНСТАНТЫ С ЯВНЫМИ ТИПАМИ Record<string, ...>
// ============================================================================

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  DRAFT: { label: 'Черновик', color: '#6b7280', bg: '#f3f4f6' },
  PENDING: { label: 'Согласование', color: '#d97706', bg: '#fef3c7' },
  PENDING_APPROVAL: { label: 'Согласование', color: '#d97706', bg: '#fef3c7' },
  APPROVED: { label: 'Утверждён', color: '#059669', bg: '#d1fae5' },
  REJECTED: { label: 'Отклонён', color: '#dc2626', bg: '#fee2e2' },
  ARCHIVED: { label: 'В архиве', color: '#6b7280', bg: '#f3f4f6' },
};

const TASK_STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  PENDING: { label: 'Ожидает', color: '#f59e0b', bg: '#fef3c7' },
  ACKNOWLEDGED: { label: 'Ознакомлена', color: '#3b82f6', bg: '#dbeafe' },
  IN_PROGRESS: { label: 'В работе', color: '#3b82f6', bg: '#dbeafe' },
  REVIEW: { label: 'На проверке', color: '#8b5cf6', bg: '#ede9fe' },
  COMPLETED: { label: 'Завершена', color: '#10b981', bg: '#d1fae5' },
  RETURNED: { label: 'Возвращена', color: '#ef4444', bg: '#fee2e2' },
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string }> = {
  LOW: { label: 'Низкий', color: '#10b981' },
  MEDIUM: { label: 'Средний', color: '#f59e0b' },
  HIGH: { label: 'Высокий', color: '#ef4444' },
};

const NOTIFICATION_TYPE_CONFIG: Record<string, { label: string; color: string }> = {
  TASK_ASSIGNED: { label: 'Новая задача', color: '#3b82f6' },
  STATUS_CHANGE: { label: 'Смена статуса', color: '#f59e0b' },
  DOCUMENT_APPROVED: { label: 'Документ утверждён', color: '#10b981' },
  DOCUMENT_REJECTED: { label: 'Документ отклонён', color: '#ef4444' },
  SYSTEM: { label: 'Системное', color: '#6b7280' },
};

// ============================================================================
// ТИПЫ
// ============================================================================

interface DashboardStats {
  myDocs: number;
  myTasks: number;
  unread: number;
  overdueTasks: number;
}

interface RecentDocument {
  id: number;
  title: string;
  status: string;
  created_at: string;
}

interface UrgentTask {
  id: number;
  title: string;
  status: string;
  priority: string;
  due_date: string;
}

interface RecentNotification {
  id: number;
  message: string;
  type: string;
  created_at: string;
  is_read: boolean;
}

// ============================================================================
// КОМПОНЕНТ
// ============================================================================

export const EmployeeDashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({
    myDocs: 0, myTasks: 0, unread: 0, overdueTasks: 0,
  });
  const [recentDocs, setRecentDocs] = useState<RecentDocument[]>([]);
  const [urgentTasks, setUrgentTasks] = useState<UrgentTask[]>([]);
  const [recentNotifs, setRecentNotifs] = useState<RecentNotification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    fetchData();
  }, [user?.id]);

  const fetchData = async () => {
    try {
      const [docsRes, tasksRes, notifsRes] = await Promise.allSettled([
        api.get('/documents/?page_size=100'),
        api.get('/notifications/tasks/'),
        api.get('/notifications/'),
      ]);

      const docsData = docsRes.status === 'fulfilled' ? docsRes.value.data : [];
      const tasksData = tasksRes.status === 'fulfilled' ? tasksRes.value.data : [];
      const notifsData = notifsRes.status === 'fulfilled' ? notifsRes.value.data : [];

      const docsList = Array.isArray(docsData) ? docsData : (docsData?.results || []);
      const tasksList = Array.isArray(tasksData) ? tasksData : (tasksData?.tasks || []);
      const notifsList = Array.isArray(notifsData) ? notifsData : (notifsData?.results || []);

      const userId = user?.id;

      // Документы пользователя
      const myDocs = docsList.filter((d: any) => {
        const ownerId = typeof d.owner === 'object' ? d.owner?.id : d.owner;
        return ownerId === userId;
      });

      // Активные задачи (не завершены)
      const myTasks = tasksList.filter((t: any) =>
        t.status !== 'COMPLETED' && t.status !== 'DONE'
      );

      // Просроченные задачи
      const now = new Date();
      const overdueTasks = myTasks.filter((t: any) =>
        t.due_date && new Date(t.due_date) < now
      );

      // Непрочитанные уведомления
      const unread = notifsList.filter((n: any) => !n.is_read).length;

      // Последние 5 документов
      const recent = [...myDocs]
        .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 5);

      // Срочные задачи (дедлайн в ближайшие 7 дней)
      const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      const urgent = myTasks
        .filter((t: any) => t.due_date && new Date(t.due_date) <= weekFromNow)
        .sort((a: any, b: any) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime())
        .slice(0, 5);

      // Последние 5 уведомлений
      const recentNotifsList = [...notifsList]
        .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 5);

      setStats({
        myDocs: myDocs.length,
        myTasks: myTasks.length,
        unread,
        overdueTasks: overdueTasks.length,
      });
      setRecentDocs(recent.map((d: any) => ({
        id: d.id, title: d.title, status: d.status, created_at: d.created_at,
      })));
      setUrgentTasks(urgent.map((t: any) => ({
        id: t.id, title: t.title, status: t.status,
        priority: t.priority, due_date: t.due_date,
      })));
      setRecentNotifs(recentNotifsList.map((n: any) => ({
        id: n.id, message: n.message, type: n.type,
        created_at: n.created_at, is_read: n.is_read,
      })));
    } catch (e) {
      console.error('Ошибка загрузки dashboard:', e);
    } finally {
      setLoading(false);
    }
  };

  // ✅ Безопасный доступ к user — если null, показываем загрузку
  if (!user) {
    return <div className="container" style={{ padding: '3rem', textAlign: 'center' }}>Загрузка профиля...</div>;
  }

  // Форматирование даты
  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—';
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Сегодня';
    if (diffDays === 1) return 'Вчера';
    if (diffDays < 7) return `${diffDays} дн. назад`;
    return date.toLocaleDateString('ru-RU');
  };

  const formatDueDate = (dateStr: string) => {
    if (!dateStr) return '—';
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = date.getTime() - now.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return `Просрочено на ${Math.abs(diffDays)} дн.`;
    if (diffDays === 0) return 'Сегодня';
    if (diffDays === 1) return 'Завтра';
    if (diffDays <= 7) return `Через ${diffDays} дн.`;
    return date.toLocaleDateString('ru-RU');
  };

  const formatTime = (dateStr: string) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  };

  // ============================================================================
  // РЕНДЕР
  // ============================================================================

  return (
    <div className="container" style={{ maxWidth: '1400px', margin: '0 auto', padding: '2rem 1rem' }}>
      {/* ===== ШАПКА ===== */}
      <header style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: '2rem', padding: '1.5rem 2rem',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        borderRadius: 12, color: 'white',
      }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700 }}>
            Добро пожаловать, {user.first_name || user.username}!
          </h1>
          <p style={{ margin: '0.5rem 0 0 0', opacity: 0.9, fontSize: '0.95rem' }}>
            Ваш рабочий стол
            {(user as any).department_name && ` • ${(user as any).department_name}`}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <Link to="/profile" style={{ color: 'white', textDecoration: 'none' }}>
            <div style={{
              width: 48, height: 48, borderRadius: '50%',
              background: 'rgba(255,255,255,0.2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1.25rem', fontWeight: 600,
            }}>
              {`${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}`.toUpperCase() || 'U'}
            </div>
          </Link>
          <button onClick={logout} className="btn" style={{
            background: 'rgba(255,255,255,0.2)', color: 'white',
            border: '1px solid rgba(255,255,255,0.3)',
          }}>Выйти</button>
        </div>
      </header>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#6b7280' }}>Загрузка данных...</div>
      ) : (
        <>
          {/* ===== СТАТИСТИКА ===== */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1.5rem', marginBottom: '2rem',
          }}>
            <StatCard
              icon={<DocumentIcon size={32} />}
              title="Мои документы"
              value={stats.myDocs}
              subtitle="Всего создано"
              color="#3b82f6"
              link="/documents"
            />
            <StatCard
              icon={<CheckCircleIcon size={32} />}
              title="Активные задачи"
              value={stats.myTasks}
              subtitle="Требуют выполнения"
              color="#10b981"
              link="/tasks"
            />
            <StatCard
              icon={<BellIcon size={32} />}
              title="Уведомления"
              value={stats.unread}
              subtitle="Непрочитанных"
              color="#f59e0b"
              link="/notifications"
              badge={stats.unread}
            />
            {stats.overdueTasks > 0 && (
              <StatCard
                icon={<AlertCircleIcon size={32} />}
                title="Просрочено"
                value={stats.overdueTasks}
                subtitle="Требуют внимания"
                color="#ef4444"
                link="/tasks"
              />
            )}
          </div>

          {/* ===== ОСНОВНОЙ КОНТЕНТ: ДВЕ КОЛОНКИ ===== */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '1.5rem', marginBottom: '2rem',
          }}>
            {/* Последние документы */}
            <div className="card" style={{ padding: 0 }}>
              <div style={{
                padding: '1rem 1.5rem', borderBottom: '1px solid #e5e7eb',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}>
                <h3 style={{ margin: 0, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <FolderIcon size={18} /> Последние документы
                </h3>
                <Link to="/documents" style={{ fontSize: '0.9rem', color: '#3b82f6', textDecoration: 'none' }}>Все →</Link>
              </div>
              <div style={{ padding: '1rem 1.5rem' }}>
                {recentDocs.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '2rem', color: '#9ca3af' }}>
                    <DocumentIcon size={32} />
                    <p style={{ marginTop: '0.5rem' }}>Нет документов</p>
                    <Link to="/documents/create" className="btn btn-primary" style={{ marginTop: '0.5rem' }}>
                      <PlusIcon size={16} /> Создать первый
                    </Link>
                  </div>
                ) : (
                  recentDocs.map(doc => {
                    const cfg = STATUS_CONFIG[doc.status] || STATUS_CONFIG.DRAFT;
                    return (
                      <Link key={doc.id} to={`/documents/${doc.id}`}
                        style={{ display: 'block', padding: '0.75rem 0', borderBottom: '1px solid #f3f4f6', textDecoration: 'none', color: 'inherit' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '0.25rem' }}>
                          <div style={{ fontWeight: 500, fontSize: '0.95rem', flex: 1 }}>{doc.title}</div>
                          <span style={{
                            fontSize: '0.7rem', padding: '0.2rem 0.5rem', borderRadius: 4,
                            background: cfg.bg, color: cfg.color,
                            whiteSpace: 'nowrap', marginLeft: '0.5rem',
                          }}>{cfg.label}</span>
                        </div>
                        <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>
                          {formatDate(doc.created_at)}
                        </div>
                      </Link>
                    );
                  })
                )}
              </div>
            </div>

            {/* Срочные задачи */}
            <div className="card" style={{ padding: 0 }}>
              <div style={{
                padding: '1rem 1.5rem', borderBottom: '1px solid #e5e7eb',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}>
                <h3 style={{ margin: 0, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <ClockIcon size={18} /> Срочные задачи
                </h3>
                <Link to="/tasks" style={{ fontSize: '0.9rem', color: '#3b82f6', textDecoration: 'none' }}>Все →</Link>
              </div>
              <div style={{ padding: '1rem 1.5rem' }}>
                {urgentTasks.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '2rem', color: '#9ca3af' }}>
                    <CheckCircleIcon size={32} />
                    <p style={{ marginTop: '0.5rem' }}>Нет срочных задач</p>
                  </div>
                ) : (
                  urgentTasks.map(task => {
                    const isOverdue = new Date(task.due_date) < new Date();
                    const tCfg = TASK_STATUS_CONFIG[task.status] || TASK_STATUS_CONFIG.PENDING;
                    const pCfg = PRIORITY_CONFIG[task.priority] || PRIORITY_CONFIG.MEDIUM;
                    return (
                      <Link key={task.id} to={`/tasks`}
                        style={{ display: 'block', padding: '0.75rem 0', borderBottom: '1px solid #f3f4f6', textDecoration: 'none', color: 'inherit' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '0.25rem' }}>
                          <div style={{ fontWeight: 500, fontSize: '0.95rem', flex: 1 }}>{task.title}</div>
                          <span style={{
                            fontSize: '0.7rem', padding: '0.2rem 0.4rem', borderRadius: 4,
                            background: pCfg.color, color: 'white',
                            whiteSpace: 'nowrap', marginLeft: '0.5rem',
                          }}>{pCfg.label}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                          <span style={{ color: tCfg.color, fontWeight: 600 }}>{tCfg.label}</span>
                          <span style={{ color: isOverdue ? '#ef4444' : '#6b7280', fontWeight: isOverdue ? 600 : 400 }}>
                            {formatDueDate(task.due_date)}
                          </span>
                        </div>
                      </Link>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* ===== ПОСЛЕДНИЕ УВЕДОМЛЕНИЯ ===== */}
          {recentNotifs.length > 0 && (
            <div className="card" style={{ padding: 0, marginBottom: '2rem' }}>
              <div style={{
                padding: '1rem 1.5rem', borderBottom: '1px solid #e5e7eb',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}>
                <h3 style={{ margin: 0, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <BellIcon size={18} /> Последние уведомления
                </h3>
                <Link to="/notifications" style={{ fontSize: '0.9rem', color: '#3b82f6', textDecoration: 'none' }}>Все →</Link>
              </div>
              <div style={{ padding: '1rem 1.5rem' }}>
                {recentNotifs.map(notif => {
                  const nCfg = NOTIFICATION_TYPE_CONFIG[notif.type] || NOTIFICATION_TYPE_CONFIG.SYSTEM;
                  return (
                    <Link key={notif.id} to="/notifications"
                      style={{
                        display: 'flex', alignItems: 'center', gap: '1rem',
                        padding: '0.75rem 0', borderBottom: '1px solid #f3f4f6',
                        textDecoration: 'none', color: 'inherit',
                        opacity: notif.is_read ? 0.7 : 1,
                      }}>
                      <div style={{
                        width: 8, height: 8, borderRadius: '50%',
                        background: notif.is_read ? '#e5e7eb' : nCfg.color,
                        flexShrink: 0,
                      }} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: notif.is_read ? 400 : 600, fontSize: '0.95rem' }}>
                          {notif.message}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: '#6b7280', marginTop: '0.25rem' }}>
                          {formatTime(notif.created_at)} • {nCfg.label}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* ===== БЫСТРЫЕ ДЕЙСТВИЯ ===== */}
          <div className="card">
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.1rem' }}>Быстрые действия</h3>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '1rem',
            }}>
              <QuickAction
                icon={<PlusIcon size={24} />}
                title="Новый документ"
                description="Создать документ"
                link="/documents/create"
                color="#3b82f6"
              />
              <QuickAction
                icon={<CheckCircleIcon size={24} />}
                title="Мои задачи"
                description={`${stats.myTasks} активных`}
                link="/tasks"
                color="#10b981"
              />
              <QuickAction
                icon={<BellIcon size={24} />}
                title="Уведомления"
                description={`${stats.unread} непрочитанных`}
                link="/notifications"
                color="#f59e0b"
              />
              <QuickAction
                icon={<DocumentIcon size={24} />}
                title="Мои документы"
                description={`${stats.myDocs} всего`}
                link="/documents"
                color="#8b5cf6"
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
};

// ============================================================================
// ВСПОМОГАТЕЛЬНЫЕ КОМПОНЕНТЫ
// ============================================================================

const StatCard: React.FC<{
  icon: React.ReactNode;
  title: string;
  value: number;
  subtitle: string;
  color: string;
  link: string;
  badge?: number;
}> = ({ icon, title, value, subtitle, color, link, badge }) => (
  <Link to={link} style={{ textDecoration: 'none', color: 'inherit' }}>
    <div className="card" style={{
      padding: '1.5rem',
      position: 'relative',
      transition: 'transform 0.2s, box-shadow 0.2s',
      cursor: 'pointer',
      borderLeft: `4px solid ${color}`,
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.transform = 'translateY(-4px)';
      e.currentTarget.style.boxShadow = '0 8px 16px rgba(0,0,0,0.1)';
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.transform = 'translateY(0)';
      e.currentTarget.style.boxShadow = 'none';
    }}>
      {badge && badge > 0 && (
        <span style={{
          position: 'absolute', top: '0.75rem', right: '0.75rem',
          background: '#ef4444', color: 'white', borderRadius: '50%',
          width: 24, height: 24, fontSize: '0.75rem',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700,
        }}>
          {badge > 99 ? '99+' : badge}
        </span>
      )}
      <div style={{ color, marginBottom: '0.75rem' }}>{icon}</div>
      <div style={{ fontSize: '2rem', fontWeight: 700, marginBottom: '0.25rem', color: '#1f2937' }}>{value}</div>
      <div style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.25rem', color: '#374151' }}>{title}</div>
      <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>{subtitle}</div>
    </div>
  </Link>
);

const QuickAction: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  link: string;
  color: string;
}> = ({ icon, title, description, link, color }) => (
  <Link to={link} style={{ textDecoration: 'none', color: 'inherit' }}>
    <div style={{
      display: 'flex', alignItems: 'center', gap: '1rem',
      padding: '1rem', borderRadius: 8,
      border: '1px solid #e5e7eb',
      transition: 'all 0.2s', cursor: 'pointer',
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.borderColor = color;
      e.currentTarget.style.background = `${color}10`;
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.borderColor = '#e5e7eb';
      e.currentTarget.style.background = 'transparent';
    }}>
      <div style={{
        width: 48, height: 48, borderRadius: 8,
        background: `${color}20`, color,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>{icon}</div>
      <div>
        <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{title}</div>
        <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>{description}</div>
      </div>
    </div>
  </Link>
);