import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { taskApi, type Task } from '../api/notifications';
import { ArrowLeftIcon, ClockIcon, AlertCircleIcon } from '../components/icons';
import '../App.css';

export const TasksPage: React.FC = () => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [resultInput, setResultInput] = useState<Record<number, string>>({});
  const [actionLoading, setActionLoading] = useState<Record<number, boolean>>({});

  const fetchTasks = async () => {
    try {
      const res = await taskApi.getAll();
      const data = Array.isArray(res.data) ? res.data : [];
      const sorted = data.sort((a, b) => {
        if (a.status === 'OVERDUE' && b.status !== 'OVERDUE') return -1;
        if (a.status !== 'OVERDUE' && b.status === 'OVERDUE') return 1;
        return new Date(b.due_date || '9999').getTime() - new Date(a.due_date || '9999').getTime();
      });
      setTasks(sorted);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchTasks(); }, []);

  const handleStart = async (id: number) => {
    setActionLoading(p => ({ ...p, [id]: true }));
    try {
      await taskApi.start(id);
      await fetchTasks();
    } catch (e) {
      alert('Ошибка');
    } finally {
      setActionLoading(p => ({ ...p, [id]: false }));
    }
  };

  const handleSubmitResult = async (id: number) => {
    const result = resultInput[id] || '';
    if (!result) return alert('Введите результат');
    setActionLoading(p => ({ ...p, [id]: true }));
    try {
      await taskApi.submitResult(id, result);
      await fetchTasks();
      setResultInput(p => ({ ...p, [id]: '' }));
    } catch (e) {
      alert('Ошибка');
    } finally {
      setActionLoading(p => ({ ...p, [id]: false }));
    }
  };

  const handleAccept = async (id: number) => {
    setActionLoading(p => ({ ...p, [id]: true }));
    try {
      await taskApi.acceptResult(id);
      await fetchTasks();
    } catch (e) {
      alert('Ошибка');
    } finally {
      setActionLoading(p => ({ ...p, [id]: false }));
    }
  };

  const handleReturn = async (id: number) => {
    const comment = prompt('Комментарий для возврата:');
    if (comment === null) return;
    setActionLoading(p => ({ ...p, [id]: true }));
    try {
      await taskApi.returnResult(id, comment);
      await fetchTasks();
    } catch (e) {
      alert('Ошибка');
    } finally {
      setActionLoading(p => ({ ...p, [id]: false }));
    }
  };

  const getStatusBadge = (status: string, dueDate: string | null) => {
    const isOverdue = dueDate && new Date(dueDate) < new Date() && status !== 'DONE';
    if (status === 'DONE') return <span className="badge badge-success">Выполнено</span>;
    if (isOverdue) return <span className="badge badge-danger">Просрочено</span>;
    if (status === 'IN_PROGRESS') return <span className="badge badge-head">В работе</span>;
    if (status === 'REVIEW') return <span className="badge badge-head">На проверке</span>;
    if (status === 'RETURNED') return <span className="badge badge-danger">Возвращено</span>;
    return <span className="badge badge-user">Ожидает</span>;
  };

  return (
    <div className="container">
      <Link to="/dashboard" className="text-muted" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', textDecoration: 'none' }}>
        <ArrowLeftIcon size={16} /> На главную
      </Link>
      <div className="page-header">
        <h2>Мои задачи</h2>
        <span className="badge badge-head">Активных: {tasks.filter(t => t.status !== 'DONE').length}</span>
      </div>
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center' }}>Загрузка...</div>
        ) : tasks.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            <p>Нет активных задач</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Документ</th>
                  <th>Срок</th>
                  <th>Статус</th>
                  <th>Приоритет</th>
                  <th style={{ textAlign: 'right' }}>Действия</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((t) => {
                  const isOverdue = t.due_date && new Date(t.due_date) < new Date() && t.status !== 'DONE';
                  return (
                    <tr key={t.id} style={{ background: isOverdue ? 'rgba(239, 68, 68, 0.03)' : 'transparent' }}>
                      <td>
                        <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>{t.document_title}</div>
                        {t.result && <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Результат: {t.result}</div>}
                        {t.review_comment && <div style={{ fontSize: '0.85rem', color: '#dc2626' }}>Комментарий: {t.review_comment}</div>}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <ClockIcon size={14} />
                          {t.due_date ? new Date(t.due_date).toLocaleDateString('ru-RU') : '—'}
                        </div>
                      </td>
                      <td>{getStatusBadge(t.status, t.due_date)}</td>
                      <td>
                        {t.priority === 'HIGH' && <span className="badge badge-danger">Высокий</span>}
                        {t.priority === 'MEDIUM' && <span className="badge badge-head">Средний</span>}
                        {t.priority === 'LOW' && <span className="badge badge-user">Низкий</span>}
                      </td>
                      <td>
                        <div className="table-actions" style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                          <Link to={`/documents/${t.document}`} className="btn btn-primary btn-small">Открыть</Link>
                          {t.status === 'PENDING' && (
                            <button className="btn btn-secondary btn-small" onClick={() => handleStart(t.id)} disabled={actionLoading[t.id]}>
                              Начать
                            </button>
                          )}
                          {(t.status === 'IN_PROGRESS' || t.status === 'RETURNED') && (
                            <>
                              <input
                                className="form-input"
                                placeholder="Результат..."
                                value={resultInput[t.id] || ''}
                                onChange={e => setResultInput(p => ({ ...p, [t.id]: e.target.value }))}
                                style={{ width: '150px' }}
                              />
                              <button className="btn btn-primary btn-small" onClick={() => handleSubmitResult(t.id)} disabled={actionLoading[t.id]}>
                                Передать
                              </button>
                            </>
                          )}
                          {t.status === 'REVIEW' && (
                            <>
                              <button className="btn btn-primary btn-small" style={{ background: 'var(--success, #10b981)' }} onClick={() => handleAccept(t.id)} disabled={actionLoading[t.id]}>
                                Принять
                              </button>
                              <button className="btn btn-danger btn-small" onClick={() => handleReturn(t.id)} disabled={actionLoading[t.id]}>
                                Вернуть
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};