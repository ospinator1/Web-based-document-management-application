import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { taskApi } from '../api/notifications';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { ArrowLeftIcon } from '../components/icons';
import '../App.css';

interface User {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  role: string;
  department: number | null;
  department_name: string;
}

interface Document {
  id: number;
  title: string;
}

export const CreateTaskPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState<User[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
  const [formData, setFormData] = useState({
    assignee: '',
    document: '',
    title: '',
    description: '',
    due_date: '',
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [usersRes, docsRes] = await Promise.all([
          api.get<User[]>('/users/'),
          api.get<Document[]>('/documents/'),
        ]);
        setUsers(Array.isArray(usersRes.data) ? usersRes.data : []);
        setDocuments(Array.isArray(docsRes.data) ? docsRes.data : []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.assignee || !formData.title) {
      alert('Заполните обязательные поля');
      return;
    }
    setSubmitting(true);
    try {
      await taskApi.create({
        assignee: Number(formData.assignee),
        document: formData.document ? Number(formData.document) : null,
        title: formData.title,
        description: formData.description,
        due_date: formData.due_date || undefined,
      });
      alert('Задача создана!');
      navigate('/tasks/assigned');
    } catch (e: any) {
      alert(e.response?.data?.error || 'Ошибка при создании задачи');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="container">Загрузка...</div>;

  return (
    <div className="container">
      <Link to="/tasks/assigned" className="text-muted" style={{ display: 'block', marginBottom: '1rem', textDecoration: 'none' }}>
        <ArrowLeftIcon size={16} /> Назад к задачам
      </Link>
      <div className="page-header">
        <h2>Создать задачу</h2>
      </div>
      <div className="card" style={{ maxWidth: '600px' }}>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Исполнитель *</label>
            <select 
              className="form-input" 
              value={formData.assignee} 
              onChange={e => setFormData(p => ({ ...p, assignee: e.target.value }))}
              required
            >
              <option value="">Выберите сотрудника</option>
              {users.map(u => (
                <option key={u.id} value={u.id}>
                  {u.first_name} {u.last_name} ({u.department_name || 'Без отдела'})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Документ (необязательно)</label>
            <select 
              className="form-input" 
              value={formData.document} 
              onChange={e => setFormData(p => ({ ...p, document: e.target.value }))}
            >
              <option value="">Без документа</option>
              {documents.map(d => (
                <option key={d.id} value={d.id}>{d.title}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Название задачи *</label>
            <input 
              className="form-input" 
              value={formData.title} 
              onChange={e => setFormData(p => ({ ...p, title: e.target.value }))}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Описание</label>
            <textarea 
              className="form-input" 
              value={formData.description} 
              onChange={e => setFormData(p => ({ ...p, description: e.target.value }))}
              rows={4}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Срок выполнения</label>
            <input 
              type="datetime-local"
              className="form-input" 
              value={formData.due_date} 
              onChange={e => setFormData(p => ({ ...p, due_date: e.target.value }))}
            />
          </div>
          <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Создание...' : 'Создать задачу'}
            </button>
            <Link to="/tasks/assigned" className="btn btn-secondary">
              Отмена
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
};