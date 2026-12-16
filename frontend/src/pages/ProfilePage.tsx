import React, { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ArrowLeftIcon, UserIcon, BuildingIcon, MailIcon, CalendarIcon, ShieldIcon, DocumentIcon, CheckCircleIcon, BellIcon, ClockIcon, HashIcon } from '../components/icons';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import '../App.css';

// Маппинг отделов: id -> название
const DEPARTMENT_MAP: Record<number, string> = {
  1: 'IT',
  2: 'HR',
  3: 'Sales',
  4: 'Finance',
  5: 'DocumentFlow',
};

// Описания ролей
const ROLE_DESCRIPTIONS: Record<string, string> = {
  DIRECTOR: 'Полный доступ ко всем функциям системы: управление документами, задачами, сотрудниками, просмотр аналитики и журнала аудита.',
  DEPARTMENT_HEAD: 'Управление документами и задачами своего отдела, согласование документов, назначение исполнителей.',
  AUDITOR: 'Просмотр журнала аудита и отчётности по действиям пользователей.',
  USER: 'Создание и редактирование собственных документов, выполнение назначенных задач.',
};

// Цвета баннеров для ролей
const ROLE_BANNER_COLORS: Record<string, string> = {
  DIRECTOR: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  DEPARTMENT_HEAD: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
  AUDITOR: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
  USER: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
};

// Цвета аватара
const AVATAR_COLORS: Record<string, string> = {
  DIRECTOR: '#764ba2',
  DEPARTMENT_HEAD: '#f5576c',
  AUDITOR: '#00f2fe',
  USER: '#43e97b',
};

interface ProfileStats {
  documents: number;
  tasks: number;
  notifications: number;
}

// Функция получения названия отдела из разных форматов данных
const getDepartmentName = (user: any): string => {
  // Если есть department_name (строка)
  if (user.department_name) return user.department_name;
  
  // Если department — это объект с полем name
  if (user.department && typeof user.department === 'object' && user.department.name) {
    return user.department.name;
  }
  
  // Если department — это число (id), маппим через DEPARTMENT_MAP
  if (typeof user.department === 'number' && DEPARTMENT_MAP[user.department]) {
    return DEPARTMENT_MAP[user.department];
  }
  
  // Если department — это строка (название)
  if (typeof user.department === 'string' && user.department) {
    return user.department;
  }
  
  return 'Не назначен';
};

export const ProfilePage: React.FC = () => {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState<ProfileStats>({ documents: 0, tasks: 0, notifications: 0 });
  const [loadingStats, setLoadingStats] = useState(true);

  useEffect(() => {
    if (!user) return;
    loadStats();
  }, [user]);

  const loadStats = async () => {
    try {
      const [docsRes, tasksRes, notifRes] = await Promise.allSettled([
        api.get('/documents/?page_size=1'),
        api.get('/tasks/my_tasks/'),
        api.get('/notifications/unread_count/'),
      ]);

      setStats({
        documents: docsRes.status === 'fulfilled' ? (docsRes.value.data?.count || docsRes.value.data?.length || 0) : 0,
        tasks: tasksRes.status === 'fulfilled' ? (tasksRes.value.data?.length || 0) : 0,
        notifications: notifRes.status === 'fulfilled' ? (notifRes.value.data?.unread_count || 0) : 0,
      });
    } catch (e) {
      console.error('Ошибка загрузки статистики:', e);
    } finally {
      setLoadingStats(false);
    }
  };

  if (!user) return null;

  const getInitials = () =>
    `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}`.toUpperCase() || 'U';

  const roleKey = String(user.role || '').toUpperCase();
  const roleLabel =
    roleKey === 'DIRECTOR' ? 'Директор' :
    roleKey === 'DEPARTMENT_HEAD' ? 'Руководитель отдела' :
    roleKey === 'AUDITOR' ? 'Аудитор' : 'Сотрудник';

  const bannerGradient = ROLE_BANNER_COLORS[roleKey] || ROLE_BANNER_COLORS.USER;
  const avatarColor = AVATAR_COLORS[roleKey] || AVATAR_COLORS.USER;
  const roleDescription = ROLE_DESCRIPTIONS[roleKey] || ROLE_DESCRIPTIONS.USER;
  
  // Получаем название отдела через универсальную функцию
  const departmentName = getDepartmentName(user);

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('ru-RU', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <div className="container" style={{ maxWidth: '900px', margin: '0 auto', padding: '2rem 1rem' }}>
      <Link to="/dashboard" className="text-muted" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem', textDecoration: 'none', fontSize: '0.9rem' }}>
        <ArrowLeftIcon size={16} /> Вернуться на главную
      </Link>

      {/* Карточка профиля с баннером */}
      <div className="card" style={{ overflow: 'hidden', padding: 0 }}>
        {/* Градиентный баннер */}
        <div style={{
          height: '160px',
          background: bannerGradient,
          position: 'relative',
        }}>
          <div style={{
            position: 'absolute',
            top: 0, left: 0, right: 0, bottom: 0,
            background: 'radial-gradient(circle at 20% 50%, rgba(255,255,255,0.1) 0%, transparent 50%)',
          }} />
        </div>

        {/* Аватар и основная информация */}
        <div style={{
          padding: '0 2rem 2rem',
          position: 'relative',
          marginTop: '-60px',
        }}>
          {/* Аватар */}
          <div style={{
            width: '120px', height: '120px', borderRadius: '50%',
            background: avatarColor,
            color: 'white',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '2.5rem', fontWeight: 700,
            border: '5px solid white',
            boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
            marginBottom: '1rem',
          }}>
            {getInitials()}
          </div>

          {/* Имя и роль */}
          <div style={{ marginBottom: '1.5rem' }}>
            <h2 style={{ margin: '0 0 0.5rem 0', fontSize: '1.75rem', fontWeight: 700, color: '#1f2937' }}>
              {user.first_name} {user.last_name}
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <span className={`badge ${roleKey === 'DIRECTOR' ? 'badge-director' : roleKey === 'DEPARTMENT_HEAD' ? 'badge-head' : 'badge-user'}`}
                    style={{ fontSize: '0.85rem', padding: '0.35rem 0.75rem' }}>
                <ShieldIcon size={14} /> {roleLabel}
              </span>
              {departmentName !== 'Не назначен' && roleKey !== 'DIRECTOR' && (
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: '#6b7280', fontSize: '0.9rem' }}>
                  <BuildingIcon size={14} /> {departmentName}
                </span>
              )}
            </div>
          </div>

          {/* Статистика */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: '1rem',
            marginBottom: '2rem',
          }}>
            <div style={{
              background: '#f9fafb',
              borderRadius: '12px',
              padding: '1rem',
              textAlign: 'center',
              border: '1px solid #e5e7eb',
            }}>
              <DocumentIcon size={24} />
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#1f2937', marginTop: '0.25rem' }}>
                {loadingStats ? '...' : stats.documents}
              </div>
              <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>Документов</div>
            </div>

            <div style={{
              background: '#f9fafb',
              borderRadius: '12px',
              padding: '1rem',
              textAlign: 'center',
              border: '1px solid #e5e7eb',
            }}>
              <CheckCircleIcon size={24} />
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#1f2937', marginTop: '0.25rem' }}>
                {loadingStats ? '...' : stats.tasks}
              </div>
              <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>Задач</div>
            </div>

            <div style={{
              background: '#f9fafb',
              borderRadius: '12px',
              padding: '1rem',
              textAlign: 'center',
              border: '1px solid #e5e7eb',
              position: 'relative',
            }}>
              <BellIcon size={24} />
              {stats.notifications > 0 && (
                <span style={{
                  position: 'absolute',
                  top: '0.5rem', right: '0.75rem',
                  background: '#ef4444',
                  color: 'white',
                  borderRadius: '50%',
                  width: '20px', height: '20px',
                  fontSize: '0.7rem',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontWeight: 700,
                }}>
                  {stats.notifications}
                </span>
              )}
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#1f2937', marginTop: '0.25rem' }}>
                {loadingStats ? '...' : stats.notifications}
              </div>
              <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>Уведомлений</div>
            </div>
          </div>

          {/* Описание роли */}
          <div style={{
            background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
            borderLeft: '4px solid #0ea5e9',
            borderRadius: '8px',
            padding: '1rem 1.25rem',
            marginBottom: '2rem',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem', fontWeight: 600, color: '#0369a1', fontSize: '0.9rem' }}>
              <ShieldIcon size={16} /> Права и возможности
            </div>
            <p style={{ margin: 0, color: '#334155', fontSize: '0.9rem', lineHeight: 1.5 }}>
              {roleDescription}
            </p>
          </div>

          {/* Детальная информация */}
          <div style={{ marginBottom: '2rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: '#1f2937', marginBottom: '1rem', paddingBottom: '0.5rem', borderBottom: '1px solid #e5e7eb' }}>
              Информация об аккаунте
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1rem' }}>
              <InfoRow icon={<MailIcon size={16} />} label="Email" value={user.email || '—'} />
              <InfoRow icon={<UserIcon size={16} />} label="Логин" value={user.username} mono />
              {roleKey !== 'DIRECTOR' && (
                <InfoRow icon={<BuildingIcon size={16} />} label="Отдел" value={departmentName} />
              )}
              <InfoRow icon={<HashIcon size={16} />} label="ID пользователя" value={String(user.id || '—')} mono />
            </div>
          </div>

          {/* Кнопки действий */}
          <div style={{
            display: 'flex',
            gap: '0.75rem',
            justifyContent: 'flex-end',
            flexWrap: 'wrap',
            paddingTop: '1.5rem',
            borderTop: '1px solid #e5e7eb',
          }}>
            <button
              className="btn btn-secondary"
              onClick={() => alert('Смена пароля осуществляется через систему Keycloak.\n\nПерейдите в настройки безопасности вашей учётной записи.')}
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <ShieldIcon size={16} /> Сменить пароль
            </button>
            <button
              className="btn btn-danger"
              onClick={logout}
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <ArrowLeftIcon size={16} /> Выйти из системы
            </button>
          </div>
        </div>
      </div>

      {/* Подсказка */}
      <div style={{
        marginTop: '1rem',
        padding: '0.75rem 1rem',
        background: '#fef3c7',
        border: '1px solid #fbbf24',
        borderRadius: '8px',
        fontSize: '0.85rem',
        color: '#92400e',
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
      }}>
        <ClockIcon size={16} />
        <span>Для изменения данных профиля (имя, email, отдел) обратитесь к администратору системы.</span>
      </div>
    </div>
  );
};

// Вспомогательный компонент для строки информации
const InfoRow: React.FC<{ icon: React.ReactNode; label: string; value: string; mono?: boolean }> = ({
  icon, label, value, mono,
}) => (
  <div style={{
    display: 'flex',
    alignItems: 'flex-start',
    gap: '0.75rem',
    padding: '0.75rem',
    background: '#f9fafb',
    borderRadius: '8px',
    border: '1px solid #e5e7eb',
  }}>
    <div style={{ color: '#6b7280', marginTop: '2px', flexShrink: 0 }}>{icon}</div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: '0.75rem', color: '#6b7280', marginBottom: '0.25rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {label}
      </div>
      <div style={{
        fontSize: '0.95rem',
        color: '#1f2937',
        fontWeight: 500,
        wordBreak: 'break-word',
        fontFamily: mono ? 'monospace' : 'inherit',
      }}>
        {value}
      </div>
    </div>
  </div>
);