import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { ArrowLeftIcon, UsersIcon, DocumentIcon, BellIcon, ChartBarIcon } from '../components/icons';

const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

interface DeptStat {
  name: string;
  count: number;
}

interface StatusStat {
  status: string;
  count: number;
}

interface DashboardStats {
  by_dept: DeptStat[];
  by_status: StatusStat[];
}

export const DirectorDashboard: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({ by_dept: [], by_status: [] });
  const [totalCount, setTotalCount] = useState({ docs: 0, users: 0, pending: 0 });
  const [loading, setLoading] = useState(true);

  if (user?.role !== 'DIRECTOR') {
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
        const [analyticsRes, usersRes, docsRes] = await Promise.all([
          api.get('/analytics/dashboard/'),
          api.get('/users/'),
          api.get('/documents/'),
        ]);
        const byDept: DeptStat[] = Array.isArray(analyticsRes.data?.by_dept) ? analyticsRes.data.by_dept : [];
        const byStatus: StatusStat[] = Array.isArray(analyticsRes.data?.by_status) ? analyticsRes.data.by_status : [];
        const docs = Array.isArray(docsRes.data) ? docsRes.data : [];
        const users = Array.isArray(usersRes.data) ? usersRes.data : [];
        const pending = byStatus.find((s: StatusStat) => s.status === 'PENDING_APPROVAL' || s.status === 'PENDING')?.count || 0;
        setStats({ by_dept: byDept, by_status: byStatus });
        setTotalCount({ docs: docs.length, users: users.length, pending });
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <div className="container">Загрузка...</div>;

  return (
    <div className="container">
      <Link to="/dashboard" className="back-link">
        <ArrowLeftIcon size={16} /> На главную
      </Link>
      <h2>Панель директора</h2>
      
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '2rem' }}>
        <div className="card stat-card">
          <DocumentIcon size={32} />
          <div>
            <div style={{ fontSize: '2rem', fontWeight: 700 }}>{totalCount.docs}</div>
            <div style={{ color: 'var(--text-muted)' }}>Всего документов</div>
          </div>
        </div>
        <div className="card stat-card">
          <UsersIcon size={32} />
          <div>
            <div style={{ fontSize: '2rem', fontWeight: 700 }}>{totalCount.users}</div>
            <div style={{ color: 'var(--text-muted)' }}>Сотрудников</div>
          </div>
        </div>
        <div className="card stat-card">
          <BellIcon size={32} />
          <div>
            <div style={{ fontSize: '2rem', fontWeight: 700 }}>{totalCount.pending}</div>
            <div style={{ color: 'var(--text-muted)' }}>На согласовании</div>
          </div>
        </div>
        <div className="card stat-card">
          <ChartBarIcon size={32} />
          <div>
            <div style={{ fontSize: '2rem', fontWeight: 700 }}>{stats.by_dept.length}</div>
            <div style={{ color: 'var(--text-muted)' }}>Отделов</div>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
        <div className="card">
          <h3>Документы по отделам</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={stats.by_dept}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" fill="#4f46e5" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3>Статусы документов</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={stats.by_status} cx="50%" cy="50%" outerRadius={100} dataKey="count" nameKey="status" label>
                {stats.by_status.map((_: StatusStat, i: number) => (
                  <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card" style={{ marginTop: '1.5rem' }}>
        <h3>Управление</h3>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <Link to="/employees" className="btn btn-primary">
            <UsersIcon size={16} /> Сотрудники
          </Link>
          <Link to="/documents" className="btn btn-secondary">
            <DocumentIcon size={16} /> Все документы
          </Link>
          <Link to="/tasks/assigned" className="btn btn-secondary">
            Назначенные задачи
          </Link>
        </div>
      </div>
    </div>
  );
};