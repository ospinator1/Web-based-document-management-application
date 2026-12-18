import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { notificationApi } from '../api/notifications';
import { BellIcon, CheckIcon, ArrowLeftIcon, DocumentIcon, AlertCircleIcon } from '../components/icons';
import '../App.css';

// Локальный тип с строгим union для поля type
interface PageNotification {
  id: number;
  message: string;
  is_read: boolean;
  created_at: string;
  link?: string;
  type: 'TASK_ASSIGNED' | 'DOCUMENT_APPROVED' | 'DOCUMENT_REJECTED' | 'INFO';
}

export const NotificationsPage: React.FC = () => {
  const [items, setItems] = useState<PageNotification[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);

  const fetchNotifications = async () => {
    try {
      const res = await notificationApi.getAll();
      const data = (res.data || []) as PageNotification[];
      setItems(data.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchNotifications(); }, []);

  const markRead = async (id: number) => {
    await api.patch(`/notifications/${id}/mark_read/`);
    setItems(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
  };

  const markAllRead = async () => {
    await notificationApi.markAllRead();
    setItems(prev => prev.map(n => ({ ...n, is_read: true })));
  };

  const filtered = filter === 'unread' ? items.filter(n => !n.is_read) : items;
  const unreadCount = items.filter(n => !n.is_read).length;

  const getIcon = (type: string) => {
    switch (type) {
      case 'TASK_ASSIGNED': return <AlertCircleIcon size={20} color="#f59e0b" />;
      case 'DOCUMENT_APPROVED': return <CheckIcon size={20} color="#10b981" />;
      case 'DOCUMENT_REJECTED': return <AlertCircleIcon size={20} color="#ef4444" />;
      default: return <DocumentIcon size={20} color="#6b7280" />;
    }
  };

  return (
    <div className="container">
      <Link to="/dashboard" className="text-muted" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', textDecoration: 'none' }}>
        <ArrowLeftIcon size={16} /> На главную
      </Link>

      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Уведомления</h2>
        {unreadCount > 0 && (
          <button className="btn btn-small btn-secondary" onClick={markAllRead}>
            <CheckIcon size={14} style={{ marginRight: '4px' }} />
            Прочитать все
          </button>
        )}
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
        <button className={`btn ${filter === 'all' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setFilter('all')}>
          Все ({items.length})
        </button>
        <button className={`btn ${filter === 'unread' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setFilter('unread')}>
          Непрочитанные ({unreadCount})
        </button>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div className="skeleton-row" style={{ height: 200 }} />
        ) : filtered.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            <BellIcon size={48} style={{ marginBottom: '1rem', opacity: 0.5 }} />
            <p>Нет уведомлений</p>
          </div>
        ) : (
          filtered.map(n => (
            <div
              key={n.id}
              className={`notification-item ${!n.is_read ? 'unread' : ''}`}
              style={{
                padding: '1rem 1.5rem',
                borderBottom: '1px solid var(--border, #e5e7eb)',
                cursor: n.link ? 'pointer' : 'default',
                background: !n.is_read ? 'rgba(79, 70, 229, 0.03)' : 'transparent',
                display: 'flex',
                gap: '1rem',
                alignItems: 'flex-start'
              }}
              onClick={() => {
                if (!n.is_read) markRead(n.id);
                if (n.link) window.location.href = n.link;
              }}
            >
              <div style={{ marginTop: '2px' }}>
                {getIcon(n.type)}
              </div>
              <div style={{ flexGrow: 1 }}>
                <div style={{ fontWeight: !n.is_read ? 600 : 400, marginBottom: '0.25rem' }}>{n.message}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {new Date(n.created_at).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
              {!n.is_read && (
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#4f46e5', marginTop: '8px' }} />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};