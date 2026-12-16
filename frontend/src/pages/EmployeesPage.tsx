import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import {
  ArrowLeftIcon, SearchIcon, UsersIcon, UserIcon,
  BuildingIcon, MailIcon, ShieldIcon, LockIcon,
  UnlockIcon, BriefcaseIcon
} from '../components/icons';
import '../App.css';

// ============================================================================
// ТИПЫ
// ============================================================================

interface Employee {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  role_display: string;
  department: number | null;
  department_name: string;
  position: string;
  is_active?: boolean;
  is_blocked?: boolean;
}

interface Department {
  id: number;
  name: string;
}

// ============================================================================
// КОНСТАНТЫ
// ============================================================================

const ROLE_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  DIRECTOR: {
    label: 'Директор',
    color: '#7c3aed',
    bg: '#ede9fe',
    icon: <ShieldIcon size={14} />,
  },
  DEPARTMENT_HEAD: {
    label: 'Руководитель отдела',
    color: '#db2777',
    bg: '#fce7f3',
    icon: <BriefcaseIcon size={14} />,
  },
  AUDITOR: {
    label: 'Аудитор',
    color: '#0891b2',
    bg: '#cffafe',
    icon: <ShieldIcon size={14} />,
  },
  USER: {
    label: 'Сотрудник',
    color: '#059669',
    bg: '#d1fae5',
    icon: <UserIcon size={14} />,
  },
};

const AVATAR_COLORS: Record<string, string> = {
  DIRECTOR: '#7c3aed',
  DEPARTMENT_HEAD: '#db2777',
  AUDITOR: '#0891b2',
  USER: '#059669',
};

// ============================================================================
// КОМПОНЕНТ
// ============================================================================

export const EmployeesPage: React.FC = () => {
  const { user } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const canManage = user?.role === 'DIRECTOR';

  const buildQuery = () => {
    const params = new URLSearchParams();
    if (selectedDepartment) params.append('department', selectedDepartment);
    if (search) params.append('search', search);
    const q = params.toString();
    return q ? `/users/?${q}` : '/users/';
  };

  const loadEmployees = async () => {
    setLoading(true);
    try {
      const res = await api.get<Employee[]>(buildQuery());
      const data = Array.isArray(res.data) ? res.data : (res.data as any)?.results || [];
      setEmployees(data);
      setError(null);
    } catch (err: any) {
      console.error('Ошибка загрузки сотрудников:', err);
      setError(err?.response?.data?.detail || 'Не удалось загрузить список сотрудников');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get<Department[]>('/users/departments/')
      .then((res) => setDepartments(Array.isArray(res.data) ? res.data : []))
      .catch((err) => console.error('Ошибка загрузки отделов:', err));
  }, []);

  useEffect(() => {
    loadEmployees();
  }, [selectedDepartment, search]);

  // ✅ ЛОКАЛЬНОЕ ОБНОВЛЕНИЕ при блокировке (без перезапроса)
  const handleBlock = async (id: number) => {
    const reason = prompt('Причина блокировки:');
    if (reason === null) return;
    try {
      await api.post(`/users/${id}/block/`, { reason });
      // Обновляем только одного сотрудника в локальном состоянии
      setEmployees((prev) =>
        prev.map((emp) =>
          emp.id === id ? { ...emp, is_blocked: true } : emp
        )
      );
    } catch {
      alert('Ошибка блокировки');
    }
  };

  // ✅ ЛОКАЛЬНОЕ ОБНОВЛЕНИЕ при разблокировке (без перезапроса)
  const handleUnblock = async (id: number) => {
    try {
      await api.post(`/users/${id}/unblock/`);
      // Обновляем только одного сотрудника в локальном состоянии
      setEmployees((prev) =>
        prev.map((emp) =>
          emp.id === id ? { ...emp, is_blocked: false } : emp
        )
      );
    } catch {
      alert('Ошибка разблокировки');
    }
  };

  // Статистика
  const stats = {
    total: employees.length,
    directors: employees.filter((e) => e.role === 'DIRECTOR').length,
    heads: employees.filter((e) => e.role === 'DEPARTMENT_HEAD').length,
    users: employees.filter((e) => e.role === 'USER').length,
    blocked: employees.filter((e) => e.is_blocked === true).length,
  };

  // Получение инициалов для аватара
  const getInitials = (emp: Employee) => {
    const initials = `${emp.first_name?.[0] || ''}${emp.last_name?.[0] || ''}`.toUpperCase();
    return initials || 'С';
  };

  // Получение ФИО
  const getFullName = (emp: Employee) => {
    const full = `${emp.last_name} ${emp.first_name}`.trim();
    return full || emp.username;
  };

  // ✅ Фильтруем карточки статистики — показываем только если значение > 0
  // "Всего" показываем всегда
  const statsCards = [
    { label: 'Всего', value: stats.total, color: '#3b82f6', icon: <UsersIcon size={24} />, alwaysShow: true },
    { label: 'Директора', value: stats.directors, color: '#7c3aed', icon: <ShieldIcon size={24} />, alwaysShow: false },
    { label: 'Руководители', value: stats.heads, color: '#db2777', icon: <BriefcaseIcon size={24} />, alwaysShow: false },
    { label: 'Сотрудники', value: stats.users, color: '#059669', icon: <UserIcon size={24} />, alwaysShow: false },
    { label: 'Заблокированы', value: stats.blocked, color: '#ef4444', icon: <LockIcon size={24} />, alwaysShow: false },
  ].filter((s) => s.alwaysShow || s.value > 0);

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
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: '#1f2937' }}>
          Сотрудники
        </h1>
        <p style={{ margin: '0.5rem 0 0 0', color: '#6b7280' }}>
          Управление персоналом организации
        </p>
      </div>

      {/* ===== ОШИБКА ===== */}
      {error && (
        <div className="card" style={{
          marginBottom: '1.5rem',
          padding: '1rem',
          background: '#fef2f2',
          border: '1px solid #fecaca',
          color: '#991b1b',
          borderRadius: 8,
        }}>
          {error}
        </div>
      )}

      {/* ===== СТАТИСТИКА (скрываем карточки со значением 0) ===== */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '1rem',
        marginBottom: '1.5rem',
      }}>
        {statsCards.map((s) => (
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

      {/* ===== ФИЛЬТРЫ (только для директора) ===== */}
      {canManage && (
        <div className="card" style={{ marginBottom: '1.5rem', padding: '1rem', background: 'white' }}>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div style={{ flex: 2, minWidth: '220px', position: 'relative' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', color: '#6b7280', marginBottom: '0.25rem' }}>
                Поиск
              </label>
              <div style={{ position: 'relative' }}>
                <div style={{
                  position: 'absolute', left: '0.75rem', top: '50%',
                  transform: 'translateY(-50%)', color: '#9ca3af',
                }}>
                  <SearchIcon size={16} />
                </div>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Имя, фамилия или логин..."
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
            </div>
            <div style={{ flex: 1, minWidth: '180px' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', color: '#6b7280', marginBottom: '0.25rem' }}>
                Отдел
              </label>
              <select
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                style={{
                  width: '100%',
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
                <option value="">Все отделы</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.name}>{d.name}</option>
                ))}
              </select>
            </div>
            <button
              className="btn btn-secondary"
              onClick={() => { setSelectedDepartment(''); setSearch(''); }}
              style={{ background: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db' }}
            >
              Сбросить
            </button>
          </div>
        </div>
      )}

      {/* ===== СПИСОК СОТРУДНИКОВ ===== */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#6b7280' }}>
          Загрузка...
        </div>
      ) : employees.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem', color: '#6b7280', background: 'white' }}>
          <UsersIcon size={48} />
          <p style={{ marginTop: '1rem', fontSize: '1.1rem' }}>
            Сотрудники не найдены
          </p>
        </div>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
          gap: '1rem',
        }}>
          {employees.map((emp, idx) => {
            const roleCfg = ROLE_CONFIG[emp.role] || ROLE_CONFIG.USER;
            const avatarColor = AVATAR_COLORS[emp.role] || AVATAR_COLORS.USER;
            const isBlocked = emp.is_blocked === true;

            return (
              <div
                key={emp.id}
                className="card"
                style={{
                  padding: '1.25rem',
                  background: 'white',
                  border: isBlocked ? '2px solid #ef4444' : '1px solid #e5e7eb',
                  opacity: isBlocked ? 0.7 : 1,
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  animation: `fadeIn 0.3s ease-out ${idx * 0.03}s both`,
                }}
                onMouseEnter={(e) => {
                  if (!isBlocked) {
                    e.currentTarget.style.transform = 'translateY(-4px)';
                    e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.12)';
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                {/* Шапка карточки: аватар + имя */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                  <div style={{
                    width: 56,
                    height: 56,
                    borderRadius: '50%',
                    background: avatarColor,
                    color: 'white',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.25rem',
                    fontWeight: 700,
                    flexShrink: 0,
                    border: '3px solid white',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                  }}>
                    {getInitials(emp)}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{
                      fontWeight: 600,
                      fontSize: '1.05rem',
                      color: '#1f2937',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}>
                      {getFullName(emp)}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#6b7280', marginTop: '0.15rem' }}>
                      @{emp.username}
                    </div>
                  </div>
                  {isBlocked && (
                    <span style={{
                      padding: '0.25rem 0.6rem',
                      borderRadius: 12,
                      background: '#fee2e2',
                      color: '#dc2626',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                    }}>
                      <LockIcon size={12} /> Заблокирован
                    </span>
                  )}
                </div>

                {/* Информация */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: '#6b7280' }}>
                    <MailIcon size={14} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {emp.email || '—'}
                    </span>
                  </div>
                  {emp.department_name && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: '#6b7280' }}>
                      <BuildingIcon size={14} />
                      <span>{emp.department_name}</span>
                    </div>
                  )}
                  {emp.position && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: '#6b7280' }}>
                      <BriefcaseIcon size={14} />
                      <span>{emp.position}</span>
                    </div>
                  )}
                </div>

                {/* Роль и действия */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: '0.75rem',
                  borderTop: '1px solid #f3f4f6',
                }}>
                  <span style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    padding: '0.3rem 0.7rem',
                    borderRadius: 12,
                    background: roleCfg.bg,
                    color: roleCfg.color,
                    fontSize: '0.8rem',
                    fontWeight: 600,
                  }}>
                    {roleCfg.icon}
                    {roleCfg.label}
                  </span>

                  {canManage && emp.id !== user?.id && (
                    <button
                      className={`btn ${isBlocked ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => isBlocked ? handleUnblock(emp.id) : handleBlock(emp.id)}
                      style={{
                        fontSize: '0.8rem',
                        padding: '0.4rem 0.8rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                      }}
                    >
                      {isBlocked ? (
                        <>
                          <UnlockIcon size={14} /> Разблокировать
                        </>
                      ) : (
                        <>
                          <LockIcon size={14} /> Заблокировать
                        </>
                      )}
                    </button>
                  )}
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