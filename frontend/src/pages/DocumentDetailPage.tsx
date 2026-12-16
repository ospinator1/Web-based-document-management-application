import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { documentApi } from '../api/documents';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import {
  ArrowLeftIcon, CheckCircleIcon, ClockIcon, DownloadIcon,
  UserIcon, BuildingIcon, CalendarIcon, HashIcon, FileTextIcon,
  UsersIcon, AlertCircleIcon, SendIcon, EditIcon, ArchiveIcon
} from '../components/icons';
import '../App.css';

type ApiDocument = Awaited<ReturnType<typeof documentApi.getById>>['data'];

type DocDetail = ApiDocument & {
  owner_name?: string | null;
  target_department_name?: string | null;
  registration_number?: string | null;
  rejection_comment?: string | null;
  review_deadline?: string | null;
  file?: string | null;
  file_size?: number | null;
  original_filename?: string | null;
};

interface RouteItem {
  id: number;
  approver: number;
  approver_name?: string;
  status: string;
  comment?: string;
  order?: number;
}

interface DirectorInfo {
  id: number;
  first_name: string;
  last_name: string;
  username: string;
}

const normalizeStatus = (s?: string | null): string =>
  s === 'PENDING_APPROVAL' ? 'PENDING' : (s || 'DRAFT');

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; gradient: string }> = {
  DRAFT: { label: 'Черновик', color: '#6b7280', bg: '#f3f4f6', gradient: 'linear-gradient(135deg, #9ca3af 0%, #6b7280 100%)' },
  PENDING: { label: 'Согласование', color: '#d97706', bg: '#fef3c7', gradient: 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)' },
  APPROVED: { label: 'Утверждён', color: '#059669', bg: '#d1fae5', gradient: 'linear-gradient(135deg, #34d399 0%, #059669 100%)' },
  REJECTED: { label: 'Отклонён', color: '#dc2626', bg: '#fee2e2', gradient: 'linear-gradient(135deg, #f87171 0%, #dc2626 100%)' },
  ARCHIVED: { label: 'В архиве', color: '#6b7280', bg: '#f3f4f6', gradient: 'linear-gradient(135deg, #9ca3af 0%, #6b7280 100%)' },
};

const ROUTE_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  PENDING: { label: 'Ожидает', color: '#d97706', bg: '#fef3c7', icon: <ClockIcon size={14} /> },
  APPROVED: { label: 'Согласовано', color: '#059669', bg: '#d1fae5', icon: <CheckCircleIcon size={14} /> },
  REJECTED: { label: 'Отклонено', color: '#dc2626', bg: '#fee2e2', icon: <AlertCircleIcon size={14} /> },
};

export const DocumentDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [doc, setDoc] = useState<DocDetail | null>(null);
  const [routes, setRoutes] = useState<RouteItem[]>([]);
  const [director, setDirector] = useState<DirectorInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [sendToDirector, setSendToDirector] = useState(false);

  const loadDoc = async () => {
    try {
      const res = await documentApi.getById(Number(id));
      setDoc(res.data);
    } catch (e) {
      console.error('Ошибка загрузки документа:', e);
    } finally {
      setLoading(false);
    }
    try {
      const res = await api.get(`/documents/${id}/approval_routes/`);
      const data = Array.isArray(res.data) ? res.data : (res.data?.results || []);
      setRoutes(data);
    } catch {
      setRoutes([]);
    }
  };

  useEffect(() => {
    loadDoc();
    api.get('/users/?role=DIRECTOR')
      .then(res => {
        const list = Array.isArray(res.data) ? res.data : [];
        if (list.length > 0) setDirector(list[0]);
      })
      .catch(() => {});
  }, [id]);

  const handleAction = async (action: 'submit_for_approval' | 'approve' | 'reject', payload?: any) => {
    setActionLoading(true);
    try {
      await api.post(`/documents/${id}/${action}/`, payload || { comment });
      setComment('');
    } catch (e: any) {
      alert(e.response?.data?.error || e.response?.data?.detail || 'Ошибка');
    } finally {
      await loadDoc();
      setActionLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!doc) return;
    try {
      const blob = await documentApi.downloadFile(Number(doc.id));
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.original_filename || doc.title || `document_${doc.id}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Ошибка при скачивании:', error);
      alert('Не удалось скачать файл. Возможно, у вас нет прав.');
    }
  };

  if (loading) {
    return (
      <div className="container" style={{ padding: '3rem', textAlign: 'center', color: '#6b7280' }}>
        Загрузка...
      </div>
    );
  }
  if (!doc) {
    return (
      <div className="container" style={{ padding: '3rem', textAlign: 'center', color: '#6b7280' }}>
        <FileTextIcon size={48} />
        <p style={{ marginTop: '1rem' }}>Документ не найден</p>
      </div>
    );
  }

  const status = normalizeStatus(doc.status);
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.DRAFT;
  const isOwner = user?.id != null && user.id === doc.owner;
  const isDirectorUser = user?.role === 'DIRECTOR';
  const isHead = user?.role === 'DEPARTMENT_HEAD';

  const canSubmit = (isOwner || isDirectorUser) && status === 'DRAFT';
  const canApprove = (isDirectorUser || isHead) && status === 'PENDING';

  const myRoute = routes.find((r: RouteItem) => r.approver === user?.id);
  const alreadyApproved = myRoute?.status === 'APPROVED';

  // Прогресс-бар статусов
  const progressSteps = [
    { key: 'DRAFT', label: 'Черновик' },
    { key: 'PENDING', label: 'Согласование' },
    { key: 'APPROVED', label: 'Утверждён' },
  ];
  const currentStepIndex = progressSteps.findIndex(s => s.key === status);

  return (
    <div className="container" style={{ maxWidth: '1200px', margin: '0 auto', padding: '2rem 1rem' }}>
      {/* Кнопка назад */}
      <Link
        to="/documents"
        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem', textDecoration: 'none', color: '#6b7280', fontSize: '0.9rem' }}
      >
        <ArrowLeftIcon size={16} /> Назад к списку документов
      </Link>

      {/* ===== ШАПКА ДОКУМЕНТА ===== */}
      <div style={{
        background: cfg.gradient,
        borderRadius: 12,
        padding: '2rem',
        marginBottom: '1.5rem',
        color: 'white',
        position: 'relative',
        overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          background: 'radial-gradient(circle at 80% 50%, rgba(255,255,255,0.15) 0%, transparent 50%)',
        }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
            <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, flex: 1 }}>{doc.title}</h1>
            <span style={{
              padding: '0.5rem 1rem', borderRadius: 20,
              background: 'rgba(255,255,255,0.25)', backdropFilter: 'blur(10px)',
              fontSize: '0.9rem', fontWeight: 600, whiteSpace: 'nowrap',
            }}>
              {cfg.label}
            </span>
          </div>
          <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', fontSize: '0.9rem', opacity: 0.95 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <UserIcon size={14} /> {doc.owner_name || '—'}
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <BuildingIcon size={14} /> {doc.target_department_name || 'Публичный'}
            </span>
            {doc.review_deadline && (
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <CalendarIcon size={14} /> Срок: {new Date(doc.review_deadline).toLocaleDateString('ru-RU')}
              </span>
            )}
            {doc.registration_number && (
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <HashIcon size={14} /> {doc.registration_number}
              </span>
            )}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem' }}>
        {/* ===== ЛЕВАЯ КОЛОНКА ===== */}
        <div>
          {/* Описание */}
          {doc.description && (
            <div className="card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
              <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.1rem', color: '#1f2937' }}>Описание</h3>
              <p style={{ margin: 0, lineHeight: 1.6, color: '#374151' }}>{doc.description}</p>
            </div>
          )}

          {/* Файл */}
          {doc.file && (
            <div className="card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
              <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.1rem', color: '#1f2937' }}>Файл документа</h3>
              <div style={{
                display: 'flex', alignItems: 'center', gap: '1rem',
                padding: '1rem', background: '#f9fafb', borderRadius: 8,
                border: '1px solid #e5e7eb',
              }}>
                <div style={{
                  width: 48, height: 48, borderRadius: 8,
                  background: '#dbeafe', color: '#3b82f6',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <FileTextIcon size={24} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.95rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {doc.original_filename || doc.title}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>
                    {doc.file_size ? `${(doc.file_size / 1024).toFixed(1)} КБ` : 'Файл документа'}
                  </div>
                </div>
                <button
                  onClick={handleDownload}
                  className="btn btn-primary"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', whiteSpace: 'nowrap' }}
                >
                  <DownloadIcon size={16} /> Скачать
                </button>
              </div>
            </div>
          )}

          {/* Причина отклонения */}
          {status === 'REJECTED' && doc.rejection_comment && (
            <div className="card" style={{
              padding: '1.25rem', marginBottom: '1.5rem',
              borderLeft: '4px solid #ef4444',
              background: '#fef2f2',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem', color: '#991b1b', fontWeight: 600 }}>
                <AlertCircleIcon size={18} /> Причина отклонения
              </div>
              <p style={{ margin: 0, color: '#7f1d1d', lineHeight: 1.5 }}>{doc.rejection_comment}</p>
            </div>
          )}

          {/* Маршрут согласования */}
          {routes.length > 0 && (
            <div className="card" style={{ padding: '1.5rem' }}>
              <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.1rem', color: '#1f2937', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <UsersIcon size={18} /> Маршрут согласования
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {routes
                  .sort((a, b) => (a.order || 0) - (b.order || 0))
                  .map((r, idx) => {
                    const rCfg = ROUTE_CONFIG[r.status] || ROUTE_CONFIG.PENDING;
                    return (
                      <div key={r.id} style={{
                        display: 'flex', alignItems: 'center', gap: '1rem',
                        padding: '1rem', background: '#f9fafb', borderRadius: 8,
                        border: '1px solid #e5e7eb',
                      }}>
                        <div style={{
                          width: 40, height: 40, borderRadius: '50%',
                          background: rCfg.bg, color: rCfg.color,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontWeight: 700, fontSize: '0.9rem', flexShrink: 0,
                        }}>
                          {idx + 1}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: '0.95rem', color: '#1f2937' }}>
                            {r.approver_name || `Пользователь #${r.approver}`}
                          </div>
                          {r.comment && (
                            <div style={{ fontSize: '0.85rem', color: '#6b7280', marginTop: '0.25rem' }}>
                              {r.comment}
                            </div>
                          )}
                        </div>
                        <span style={{
                          display: 'flex', alignItems: 'center', gap: '0.3rem',
                          padding: '0.3rem 0.7rem', borderRadius: 12,
                          background: rCfg.bg, color: rCfg.color,
                          fontSize: '0.8rem', fontWeight: 600, whiteSpace: 'nowrap',
                        }}>
                          {rCfg.icon} {rCfg.label}
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </div>

        {/* ===== ПРАВАЯ КОЛОНКА ===== */}
        <div>
          {/* Прогресс статуса */}
          <div className="card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.1rem', color: '#1f2937' }}>Прогресс</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {progressSteps.map((step, idx) => {
                const isActive = idx === currentStepIndex;
                const isDone = idx < currentStepIndex;
                return (
                  <div key={step.key} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{
                      width: 32, height: 32, borderRadius: '50%',
                      background: isDone ? '#10b981' : isActive ? cfg.color : '#e5e7eb',
                      color: isDone || isActive ? 'white' : '#9ca3af',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '0.85rem', fontWeight: 700, flexShrink: 0,
                    }}>
                      {isDone ? <CheckCircleIcon size={16} /> : idx + 1}
                    </div>
                    <div style={{
                      flex: 1,
                      fontWeight: isActive ? 600 : 400,
                      color: isActive ? cfg.color : isDone ? '#10b981' : '#9ca3af',
                      fontSize: '0.9rem',
                    }}>
                      {step.label}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Действия */}
          <div className="card" style={{ padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.1rem', color: '#1f2937' }}>Действия</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <button
                onClick={handleDownload}
                className="btn btn-secondary"
                style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
              >
                <DownloadIcon size={16} /> Скачать файл
              </button>

              {canSubmit && (
                <>
                  {director && !isDirectorUser && (
                    <label style={{
                      display: 'flex', alignItems: 'center', gap: '0.5rem',
                      padding: '0.75rem', background: '#f9fafb', borderRadius: 8,
                      cursor: 'pointer', fontSize: '0.9rem', color: '#374151',
                    }}>
                      <input
                        type="checkbox"
                        checked={sendToDirector}
                        onChange={(e) => setSendToDirector(e.target.checked)}
                      />
                      Отправить лично директору ({director.first_name} {director.last_name})
                    </label>
                  )}
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      const payload = sendToDirector && director
                        ? { approver_ids: [director.id] }
                        : {};
                      handleAction('submit_for_approval', payload);
                    }}
                    disabled={actionLoading}
                    style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
                  >
                    <SendIcon size={16} />
                    {sendToDirector ? 'Отправить директору' : 'Отправить на согласование'}
                  </button>
                </>
              )}

              {canApprove && !alreadyApproved && (
                <>
                  <textarea
                    className="form-input"
                    placeholder="Комментарий (необязательно)"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    rows={3}
                    style={{ width: '100%', resize: 'vertical' }}
                  />
                  <button
                    className="btn"
                    style={{
                      width: '100%', background: '#10b981', color: 'white',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                    }}
                    onClick={() => handleAction('approve')}
                    disabled={actionLoading}
                  >
                    <CheckCircleIcon size={16} /> {actionLoading ? 'Отправка...' : 'Утвердить'}
                  </button>
                  <button
                    className="btn"
                    style={{
                      width: '100%', background: '#ef4444', color: 'white',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                    }}
                    onClick={() => handleAction('reject')}
                    disabled={actionLoading}
                  >
                    <AlertCircleIcon size={16} /> Отклонить
                  </button>
                </>
              )}

              {alreadyApproved && status === 'PENDING' && (
                <div style={{
                  padding: '0.75rem', background: '#dbeafe', borderRadius: 8,
                  fontSize: '0.85rem', color: '#1e40af', textAlign: 'center',
                }}>
                  <CheckCircleIcon size={16} /> Вы уже согласовали документ
                </div>
              )}

              {isOwner && status === 'PENDING' && !isDirectorUser && (
                <div style={{
                  padding: '0.75rem', background: '#fef3c7', borderRadius: 8,
                  fontSize: '0.85rem', color: '#92400e', textAlign: 'center',
                }}>
                  <ClockIcon size={16} /> Ожидает согласования
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};