import React from 'react';
import { UsersIcon } from './icons';

interface User {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  role: string;
  department_name?: string;
}

interface VirtualUserListProps {
  users: User[];
  isLoading: boolean;
  getRoleBadge: (role: string) => React.ReactNode;
}

export const VirtualUserList: React.FC<VirtualUserListProps> = ({
  users,
  isLoading,
  getRoleBadge,
}) => {
  if (isLoading) {
    return (
      <div className="loading-container">
        <div className="skeleton-list">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="skeleton-row" />
          ))}
        </div>
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon">
          <UsersIcon size={48} />
        </div>
        <div className="empty-text">Сотрудники не найдены</div>
      </div>
    );
  }

  return (
    <div className="table-container">
      <table className="data-table">
        <thead>
          <tr>
            <th style={{ width: '50px' }}></th>
            <th>ФИО</th>
            <th>Логин</th>
            <th>Отдел</th>
            <th>Роль</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id}>
              <td>
                <div className="user-avatar">
                  {(user.first_name?.[0] || user.username?.[0] || 'U').toUpperCase()}
                </div>
              </td>
              <td style={{ fontWeight: 500 }}>
                {user.last_name} {user.first_name}
              </td>
              <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>
                @{user.username}
              </td>
              <td>{user.department_name || '—'}</td>
              <td>{getRoleBadge(user.role)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};