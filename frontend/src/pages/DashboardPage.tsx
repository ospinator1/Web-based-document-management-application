import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { api } from '../api/client';
import {
  DocumentIcon, UsersIcon, BellIcon, CheckCircleIcon,
  ChartBarIcon, ArchiveIcon, ClockIcon, AlertCircleIcon, TrendingUpIcon
} from '../components/icons';
import '../App.css';

// ============================================================================
// ТИПЫ
// ============================================================================

interface DashboardStats {
  documents: {
    total: number;
    draft: number;
    pending: number;
    approved: number;
  };
  tasks: {
    total: number;
    pending: number;
    in_progress: number;
    completed: number;
    overdue: number;
  };
  notifications: {
    unread: number;
  };
}

interface RecentDocument {
  id: number;
  title: string;
  status: string;
  created_at: string;
  owner_name?: string;
}

interface UrgentTask {
  id: number;
  title: string;
  status: string;
  due_date: string;
  priority: string;
}

interface RecentActivity {
  id: number;
  user_name: string;
  action: string;
  object_type: string;
  created_at: string;
}

// ============================================================================
// СЛОВАРИ ПЕРЕВОДОВ (все на русском)
// ============================================================================

const STATUS_COLORS: Record<string, string> = {
  DRAFT: '#6b7280',
  PENDING: '#f59e0b',
  PENDING_APPROVAL: '#f59e0b',
  APPROVED: '#10b981',
  REJECTED: '#ef4444',
  ARCHIVED: '#9ca3af',
};

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Черновик',
  PENDING: 'Согласование',
  PENDING_APPROVAL: 'Согласование',
  APPROVED: 'Утверждён',
  REJECTED: 'Отклонён',
  ARCHIVED: 'В архиве',
};

const PRIORITY_COLORS: Record<string, string> = {
  LOW: '#10b981',
  MEDIUM: '#f59e0b',
  HIGH: '#ef4444',
};

const PRIORITY_LABELS: Record<string, string> = {
  LOW: 'Низкий',
  MEDIUM: 'Средний',
  HIGH: 'Высокий',
};

const ACTION_LABELS: Record<string, string> = {
  CREATE: 'Создание',
  UPDATE: 'Редактирование',
  DELETE: 'Удаление',
  APPROVE: 'Утверждение',
  REJECT: 'Отклонение',
  SUBMIT_FOR_APPROVAL: 'Отправка на согласование',
  ARCHIVE: 'Архивирование',
  DOWNLOAD: 'Скачивание',
  CHANGE_STATUS: 'Смена статуса',
  COMPLETE_TASK: 'Завершение задачи',
  START_TASK: 'Начало задачи',
  ACKNOWLEDGE_TASK: 'Ознакомление с задачей',
  ASSIGN_EXECUTORS: 'Назначение исполнителей',
};

const OBJECT_TYPE_LABELS: Record<string, string> = {
  Document: 'Документ',
  Task: 'Задача',
  User: 'Пользователь',
  Notification: 'Уведомление',
  ApprovalRoute: 'Маршрут согласования',
  UserGroup: 'Отдел',
};

// ============================================================================
// КОМПОНЕНТ
// ============================================================================

export const DashboardPage: React.FC = () => {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentDocs, setRecentDocs] = useState<RecentDocument[]>([]);
  const [urgentTasks, setUrgentTasks] = useState<UrgentTask[]>([]);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadDashboardData();
    }
  }, [user]);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const [docsRes, tasksRes, notifRes, activityRes] = await Promise.allSettled([
        api.get('/documents/?page_size=5'),
        api.get('/tasks/my_tasks/'),
        api.get('/notifications/unread_count/'),
        user?.role === 'DIRECTOR' ? api.get('/audit-logs/?page_size=5') : Promise.resolve({ data: [] }),
      ]);

      const docsData = docsRes.status === 'fulfilled' ? docsRes.value.data : { results: [], count: 0 };
      const docsList = Array.isArray(docsData) ? docsData : (docsData.results || []);

      const docsStats = {
        total: docsData.count || docsList.length || 0,
        draft: docsList.filter((d: any) => d.status === 'DRAFT').length,
        pending: docsList.filter((d: any) => d.status === 'PENDING' || d.status === 'PENDING_APPROVAL').length,
        approved: docsList.filter((d: any) => d.status === 'APPROVED').length,
      };

      const tasksData = tasksRes.status === 'fulfilled' ? tasksRes.value.data : [];
      const tasksList = Array.isArray(tasksData) ? tasksData : (tasksData.tasks || []);
      const now = new Date();

      const tasksStats = {
        total: tasksList.length,
        pending: tasksList.filter((t: any) => t.status === 'PENDING').length,
        in_progress: tasksList.filter((t: any) => t.status === 'IN_PROGRESS').length,
        completed: tasksList.filter((t: any) => t.status === 'COMPLETED').length,
        overdue: tasksList.filter((t: any) => t.due_date && new Date(t.due_date) < now && t.status !== 'COMPLETED').length,
      };

      const notifData = notifRes.status === 'fulfilled' ? notifRes.value.data : { unread_count: 0 };
      const notifStats = {
        unread: notifData.unread_count || 0,
      };

      setStats({
        documents: docsStats,
        tasks: tasksStats,
        notifications: notifStats,
      });

      setRecentDocs(docsList.slice(0, 5).map((d: any) => ({
        id: d.id,
        title: d.title,
        status: d.status,
        created_at: d.created_at,
        owner_name: d.owner_name || d.owner?.username,
      })));

      const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      const urgent = tasksList
        .filter((t: any) => t.due_date && new Date(t.due_date) <= weekFromNow && t.status !== 'COMPLETED')
        .sort((a: any, b: any) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime())
        .slice(0, 5)
        .map((t: any) => ({
          id: t.id,
          title: t.title,
          status: t.status,
          due_date: t.due_date,
          priority: t.priority,
        }));
      setUrgentTasks(urgent);

      if (user?.role === 'DIRECTOR') {
        const actData = activityRes.status === 'fulfilled' ? activityRes.value.data : [];
        const actList = Array.isArray(actData) ? actData : (actData.results || []);
        setRecentActivity(actList.slice(0, 5).map((a: any) => ({
          id: a.id,
          user_name: a.user_name,
          action: a.action,
          object_type: a.object_type,
          created_at: a.created_at,
        })));
      }
    } catch (error) {
      console.error('Ошибка загрузки дашборда:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  const isDirector = user.role === 'DIRECTOR' || String(user.role).toUpperCase() === 'DIRECTOR';
  const canManageEmployees = ['DIRECTOR', 'DEPARTMENT_HEAD'].includes(String(user.role).toUpperCase());

  const formatDate = (dateStr: string) => {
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

  return (
    <div className="container" style={{ maxWidth: '1400px', margin: '0 auto', padding: '2rem 1rem' }}>
      {/* Шапка */}
      <header style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '2rem',
        padding: '1.5rem',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        borderRadius: '12px',
        color: 'white',
      }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700 }}>
            Добро пожаловать, {user.first_name || user.username}!
          </h1>
          <p style={{ margin: '0.5rem 0 0 0', opacity: 0.9 }}>
            {isDirector ? 'Панель управления директора' : 'Панель управления'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <Link to="/profile" style={{ color: 'white', textDecoration: 'none' }}>
            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.25rem',
              fontWeight: 600,
            }}>
              {`${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}`.toUpperCase() || 'U'}
            </div>
          </Link>
          <button onClick={logout} className="btn" style={{
            background: 'rgba(255,255,255,0.2)',
            color: 'white',
            border: '1px solid rgba(255,255,255,0.3)',
          }}>
            Выйти
          </button>
        </div>
      </header>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem' }}>Загрузка...</div>
      ) : (
        <>
          {/* Статистические карточки */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: '1.5rem',
            marginBottom: '2rem'
          }}>
            <StatCard
              icon={<DocumentIcon size={32} />}
              title="Документы"
              value={stats?.documents.total || 0}
              subtitle={`${stats?.documents.pending || 0} на согласовании`}
              color="#3b82f6"
              link="/documents"
            />
            <StatCard
              icon={<CheckCircleIcon size={32} />}
              title="Мои задачи"
              value={stats?.tasks.total || 0}
              subtitle={`${stats?.tasks.in_progress || 0} в работе`}
              color="#10b981"
              link="/tasks"
            />
            <StatCard
              icon={<BellIcon size={32} />}
              title="Уведомления"
              value={stats?.notifications.unread || 0}
              subtitle="непрочитанных"
              color="#f59e0b"
              link="/notifications"
              badge={stats?.notifications.unread || 0}
            />
            {/* ✅ ИСПРАВЛЕНО: явное сравнение вместо && с числом */}
            {stats && stats.tasks.overdue > 0 && (
              <StatCard
                icon={<AlertCircleIcon size={32} />}
                title="Просрочено"
                value={stats.tasks.overdue}
                subtitle="требуют внимания"
                color="#ef4444"
                link="/tasks"
              />
            )}
          </div>

          {/* Основной контент: две колонки */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '1.5rem',
            marginBottom: '2rem'
          }}>
            {/* Последние документы */}
            <div className="card" style={{ padding: 0 }}>
              <div style={{
                padding: '1rem 1.5rem',
                borderBottom: '1px solid #e5e7eb',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Последние документы</h3>
                <Link to="/documents" style={{ fontSize: '0.9rem', color: '#3b82f6', textDecoration: 'none' }}>
                  Все →
                </Link>
              </div>
              <div style={{ padding: '1rem 1.5rem' }}>
                {recentDocs.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '2rem', color: '#9ca3af' }}>
                    Нет документов
                  </div>
                ) : (
                  recentDocs.map(doc => (
                    <Link
                      key={doc.id}
                      to={`/documents/${doc.id}`}
                      style={{
                        display: 'block',
                        padding: '0.75rem 0',
                        borderBottom: '1px solid #f3f4f6',
                        textDecoration: 'none',
                        color: 'inherit'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '0.25rem' }}>
                        <div style={{ fontWeight: 500, fontSize: '0.95rem', flex: 1 }}>
                          {doc.title}
                        </div>
                        <span style={{
                          fontSize: '0.75rem',
                          padding: '0.25rem 0.5rem',
                          borderRadius: '4px',
                          background: STATUS_COLORS[doc.status] || '#6b7280',
                          color: 'white',
                          whiteSpace: 'nowrap',
                          marginLeft: '0.5rem'
                        }}>
                          {STATUS_LABELS[doc.status] || doc.status}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>
                        {formatDate(doc.created_at)}
                        {doc.owner_name && ` • ${doc.owner_name}`}
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </div>

            {/* Срочные задачи */}
            <div className="card" style={{ padding: 0 }}>
              <div style={{
                padding: '1rem 1.5rem',
                borderBottom: '1px solid #e5e7eb',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <h3 style={{ margin: 0, fontSize: '1.1rem' }}>
                  <ClockIcon size={18} /> Срочные задачи
                </h3>
                <Link to="/tasks" style={{ fontSize: '0.9rem', color: '#3b82f6', textDecoration: 'none' }}>
                  Все →
                </Link>
              </div>
              <div style={{ padding: '1rem 1.5rem' }}>
                {urgentTasks.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '2rem', color: '#9ca3af' }}>
                    Нет срочных задач
                  </div>
                ) : (
                  urgentTasks.map(task => {
                    const isOverdue = new Date(task.due_date) < new Date();
                    const priorityLabel = PRIORITY_LABELS[task.priority] || task.priority;
                    return (
                      <Link
                        key={task.id}
                        to={`/tasks`}
                        style={{
                          display: 'block',
                          padding: '0.75rem 0',
                          borderBottom: '1px solid #f3f4f6',
                          textDecoration: 'none',
                          color: 'inherit'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '0.25rem' }}>
                          <div style={{ fontWeight: 500, fontSize: '0.95rem', flex: 1 }}>
                            {task.title}
                          </div>
                          <span style={{
                            fontSize: '0.7rem',
                            padding: '0.2rem 0.4rem',
                            borderRadius: '4px',
                            background: PRIORITY_COLORS[task.priority] || '#6b7280',
                            color: 'white',
                            whiteSpace: 'nowrap',
                            marginLeft: '0.5rem'
                          }}>
                            {priorityLabel}
                          </span>
                        </div>
                        <div style={{
                          fontSize: '0.8rem',
                          color: isOverdue ? '#ef4444' : '#6b7280',
                          fontWeight: isOverdue ? 600 : 400
                        }}>
                          {formatDueDate(task.due_date)}
                        </div>
                      </Link>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* ===== БЫСТРЫЕ ДЕЙСТВИЯ (сгруппированы) ===== */}
          <div className="card" style={{ marginBottom: '2rem' }}>
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.1rem' }}>Быстрые действия</h3>

            {/* Основные действия — для всех ролей (3 в ряд) */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '1rem',
              marginBottom: canManageEmployees || isDirector ? '1rem' : 0,
            }}>
              <QuickAction
                icon={<DocumentIcon size={24} />}
                title="Документы"
                description="Реестр и создание"
                link="/documents"
                color="#3b82f6"
              />
              <QuickAction
                icon={<CheckCircleIcon size={24} />}
                title="Мои задачи"
                description="Просмотр и управление"
                link="/tasks"
                color="#10b981"
              />
              <QuickAction
                icon={<BellIcon size={24} />}
                title="Уведомления"
                description={`${stats?.notifications.unread || 0} непрочитанных`}
                link="/notifications"
                color="#f59e0b"
              />
            </div>

            {/* Для директора и руководителей отделов */}
            {canManageEmployees && (
              <>
                <div style={{
                  fontSize: '0.85rem',
                  color: '#6b7280',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  marginBottom: '0.75rem',
                  marginTop: '0.5rem',
                  paddingTop: '1rem',
                  borderTop: '1px solid #f3f4f6',
                }}>
                  Управление
                </div>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, 1fr)',
                  gap: '1rem',
                  marginBottom: isDirector ? '1rem' : 0,
                }}>
                  <QuickAction
                    icon={<ArchiveIcon size={24} />}
                    title="Архив"
                    description="Утверждённые и отклонённые"
                    link="/archive"
                    color="#6b7280"
                  />
                  <QuickAction
                    icon={<UsersIcon size={24} />}
                    title="Сотрудники"
                    description="Управление персоналом"
                    link="/employees"
                    color="#8b5cf6"
                  />
                </div>
              </>
            )}

            {/* Только для директора */}
            {isDirector && (
              <>
                <div style={{
                  fontSize: '0.85rem',
                  color: '#6b7280',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  marginBottom: '0.75rem',
                  marginTop: '0.5rem',
                  paddingTop: '1rem',
                  borderTop: '1px solid #f3f4f6',
                }}>
                  Администрирование
                </div>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, 1fr)',
                  gap: '1rem',
                }}>
                  <QuickAction
                    icon={<ChartBarIcon size={24} />}
                    title="Аналитика"
                    description="Статистика системы"
                    link="/admin/dashboard"
                    color="#06b6d4"
                  />
                  <QuickAction
                    icon={<TrendingUpIcon size={24} />}
                    title="Журнал аудита"
                    description="Действия пользователей"
                    link="/audit-log"
                    color="#ef4444"
                  />
                </div>
              </>
            )}
          </div>

          {/* Последняя активность (только для директора) */}
          {isDirector && recentActivity.length > 0 && (
            <div className="card" style={{ padding: 0 }}>
              <div style={{
                padding: '1rem 1.5rem',
                borderBottom: '1px solid #e5e7eb',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <h3 style={{ margin: 0, fontSize: '1.1rem' }}>
                  <TrendingUpIcon size={18} /> Последняя активность
                </h3>
                <Link to="/audit-log" style={{ fontSize: '0.9rem', color: '#3b82f6', textDecoration: 'none' }}>
                  Весь журнал →
                </Link>
              </div>
              <div style={{ padding: '1rem 1.5rem' }}>
                {recentActivity.map(activity => {
                  const actionLabel = ACTION_LABELS[activity.action] || activity.action;
                  const objectTypeLabel = OBJECT_TYPE_LABELS[activity.object_type] || activity.object_type;

                  return (
                    <div
                      key={activity.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '1rem',
                        padding: '0.75rem 0',
                        borderBottom: '1px solid #f3f4f6'
                      }}
                    >
                      <div style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '50%',
                        background: '#f3f4f6',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.9rem',
                        fontWeight: 600,
                        color: '#6b7280',
                      }}>
                        {activity.user_name?.[0]?.toUpperCase() || '?'}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '0.9rem', fontWeight: 500 }}>
                          {activity.user_name}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>
                          {actionLabel} • {objectTypeLabel}
                        </div>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#9ca3af', whiteSpace: 'nowrap' }}>
                        {formatDate(activity.created_at)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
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
    }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-4px)';
        e.currentTarget.style.boxShadow = '0 8px 16px rgba(0,0,0,0.1)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = 'none';
      }}>
      {/* ✅ ИСПРАВЛЕНО: !!badge вместо badge, чтобы 0 не рендерился */}
      {!!badge && badge > 0 && (
        <span style={{
          position: 'absolute',
          top: '1rem',
          right: '1rem',
          background: '#ef4444',
          color: 'white',
          borderRadius: '50%',
          width: '24px',
          height: '24px',
          fontSize: '0.75rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 700,
        }}>
          {badge > 99 ? '99+' : badge}
        </span>
      )}
      <div style={{ color, marginBottom: '1rem' }}>
        {icon}
      </div>
      <div style={{ fontSize: '2rem', fontWeight: 700, marginBottom: '0.25rem' }}>
        {value}
      </div>
      <div style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.25rem' }}>
        {title}
      </div>
      <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>
        {subtitle}
      </div>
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
      display: 'flex',
      alignItems: 'center',
      gap: '1rem',
      padding: '1rem',
      borderRadius: '8px',
      border: '1px solid #e5e7eb',
      transition: 'all 0.2s',
      cursor: 'pointer',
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
        width: '48px',
        height: '48px',
        borderRadius: '8px',
        background: `${color}20`,
        color: color,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        {icon}
      </div>
      <div>
        <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{title}</div>
        <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>{description}</div>
      </div>
    </div>
  </Link>
);