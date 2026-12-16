import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { ArrowLeftIcon, UsersIcon, DocumentIcon, CheckCircleIcon } from '../components/icons';

export const DepartmentHeadDashboard: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<any>({ dept_docs: 0, dept_users: 0, pending: 0 });
  const [loading, setLoading] = useState(true);

  if (user?.role !== 'DEPARTMENT_HEAD') {
    return (
      <div className="container">
        <h1>403</h1>
        <p>Доступ запрещен</p>
        <Link to="/dashboard" className="btn btn-primary">Назад</Link>
      </div>
    );
  }

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [docsRes, usersRes] = await Promise.all([
          api.get('/documents/'),
          api.get('/users/'),
        ]);
        const docs = Array.isArray(docsRes.data) ? docsRes.data : [];
        const users = Array.isArray(usersRes.data) ? usersRes.data : [];
        const deptDocs = docs.filter(d => d.target_department === user.department);
        const deptUsers = users.filter(u => u.department === user.department);
        const pending = deptDocs.filter(d => d.status === 'PENDING_APPROVAL').length;
        setStats({ dept_docs: deptDocs.length, dept_users: deptUsers.length, pending });
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user]);

  if (loading) return <div className="container">Загрузка...</div>;

  return (
    <div className="container">
      <Link to="/dashboard" className="back-link">
        <ArrowLeftIcon size={16} /> На главную
      </Link>
      <h2>Панель руководителя отдела</h2>
      
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '2rem' }}>
        <div className="card stat-card">
          <DocumentIcon size={32} />
          <div>
            <div style={{ fontSize: '2rem', fontWeight: 700 }}>{stats.dept_docs}</div>
            <div style={{ color: 'var(--text-muted)' }}>Документов отдела</div>
          </div>
        </div>
        <div className="card stat-card">
          <UsersIcon size={32} />
          <div>
            <div style={{ fontSize: '2rem', fontWeight: 700 }}>{stats.dept_users}</div>
            <div style={{ color: 'var(--text-muted)' }}>Сотрудников</div>
          </div>
        </div>
        <div className="card stat-card">
          <CheckCircleIcon size={32} />
          <div>
            <div style={{ fontSize: '2rem', fontWeight: 700 }}>{stats.pending}</div>
            <div style={{ color: 'var(--text-muted)' }}>На согласовании</div>
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Управление отделом</h3>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <Link to="/documents" className="btn btn-primary">
            <DocumentIcon size={16} /> Документы отдела
          </Link>
          <Link to="/employees" className="btn btn-secondary">
            <UsersIcon size={16} /> Сотрудники отдела
          </Link>
          <Link to="/tasks" className="btn btn-secondary">
            Задачи
          </Link>
        </div>
      </div>
    </div>
  );
};