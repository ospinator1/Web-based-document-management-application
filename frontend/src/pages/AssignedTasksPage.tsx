import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { taskApi, type Task } from '../api/notifications';
import { ArrowLeftIcon, ClockIcon, PlusIcon } from '../components/icons';
import '../App.css';

export const AssignedTasksPage: React.FC = () => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTasks = async () => {
    try {
      const res = await taskApi.getCreatedTasks();
      setTasks(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Ошибка загрузки задач:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchTasks(); }, []);

  const getStatusBadge = (task: Task) => {
    if (task.status === 'COMPLETED') return <span className="badge badge-success">Выполнено</span>;
    if (task.is_overdue) return <span className="badge badge-danger">Просрочено</span>;
    if (task.status === 'ACKNOWLEDGED') return <span className="badge badge-head">Ознакомился</span>;
    return <span className="badge badge-user">Ожидает</span>;
  };

  return (
    <div className="container">
      <Link to="/dashboard" className="text-muted" style={{ display: 'block', marginBottom: '1rem', textDecoration: 'none' }}>
        <ArrowLeftIcon size={16} /> На главную
      </Link>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Назначенные задачи</h2>
        <Link to="/tasks/create" className="btn btn-primary">
          <PlusIcon size={16} /> Создать задачу
        </Link>
      </div>
      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center' }}>Загрузка...</div>
        ) : tasks.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            Вы еще не назначали задач
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Задача</th>
                  <th>Исполнитель</th>
                  <th>Документ</th>
                  <th>Срок</th>
                  <th>Статус</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((t) => (
                  <tr key={t.id} style={{ background: t.is_overdue ? 'rgba(239, 68, 68, 0.03)' : 'transparent' }}>
                    <td>
                      <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>{t.title}</div>
                      {t.description && <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{t.description}</div>}
                    </td>
                    <td>{t.assignee_name}</td>
                    <td>
                      {t.document ? (
                        <Link to={`/documents/${t.document}`} className="btn btn-secondary btn-small">
                          Открыть
                        </Link>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <ClockIcon size={14} />
                        {t.due_date ? new Date(t.due_date).toLocaleDateString('ru-RU') : '—'}
                      </div>
                    </td>
                    <td>{getStatusBadge(t)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};