import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import type { PieLabelRenderProps } from 'recharts';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { ArrowLeftIcon } from '../components/icons';
import type { DashboardStats } from '../api/analytics';

const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

const renderPieLabel = ({ status, percent }: PieLabelRenderProps & { status?: string }) => {
  const safeStatus = String(status ?? '');
  const safePercent = typeof percent === 'number' ? percent : 0;
  return `${safeStatus} ${(safePercent * 100).toFixed(0)}%`;
};

export const AdminDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({ by_dept: [], by_status: [] });
  const [loading, setLoading] = useState(true);

  if (user?.role !== 'DIRECTOR') {
    return (
      <div className="container error-page">
        <h1>403</h1>
        <p>Доступ запрещен. Эта страница доступна только директору.</p>
        <Link to="/dashboard" className="btn btn-primary">Назад</Link>
      </div>
    );
  }

  useEffect(() => {
    let cancelled = false;
    const fetchStats = async () => {
      try {
        const res = await api.get('/analytics/dashboard/');
        if (!cancelled) {
          setStats({
            by_dept: Array.isArray(res.data?.by_dept) ? res.data.by_dept : [],
            by_status: Array.isArray(res.data?.by_status) ? res.data.by_status : [],
          });
        }
      } catch (e) {
        console.error('Ошибка загрузки аналитики:', e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchStats();
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <div className="container">
        <div className="skeleton-row" style={{ height: 400 }} />
      </div>
    );
  }

  return (
    <div className="container">
      <Link to="/dashboard" className="back-link">
        <ArrowLeftIcon size={16} /> На главную
      </Link>
      <h2>Аналитика документооборота</h2>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginTop: '1.5rem' }}>
        <div className="card">
          <h3>Документы по отделам</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={stats.by_dept}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#4f46e5" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3>Статусы документов</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={stats.by_status}
                cx="50%"
                cy="50%"
                outerRadius={100}
                dataKey="count"
                nameKey="status"
                label={renderPieLabel}
              >
                {stats.by_status.map((_, i) => (
                  <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};