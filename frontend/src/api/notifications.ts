import { api } from './client';

export interface Notification {
  id: number;
  message: string;
  link?: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

export interface Task {
  id: number;
  assignee: number;
  assignee_name: string;
  created_by: number;
  created_by_name: string;
  document: number | null;
  document_title: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  due_date: string | null;
  result: string;
  review_comment: string;
  acknowledged_at: string | null;
  completed_at: string | null;
  created_at: string;
  is_overdue: boolean;
}

export const notificationApi = {
  getAll: () => api.get<Notification[]>('/notifications/'),
  markRead: (id: number) => api.patch(`/notifications/${id}/mark_read/`),
  markAllRead: () => api.post('/notifications/mark_all_read/'),
  getUnreadCount: () => api.get<{ unread_count: number }>('/notifications/unread_count/'),
  getTasks: () => api.get<Task[]>('/notifications/tasks/'),
};

export const taskApi = {
  getAll: () => api.get<Task[]>('/tasks/'),
  getMyTasks: () => api.get<Task[]>('/tasks/my_tasks/'),
  getCreatedTasks: () => api.get<Task[]>('/tasks/created_tasks/'),
  acknowledge: (id: number) => api.post<Task>(`/tasks/${id}/acknowledge/`),
  complete: (id: number) => api.post<Task>(`/tasks/${id}/complete/`),
  start: (id: number) => api.post<Task>(`/tasks/${id}/start/`),
  submitResult: (id: number, result: string) => api.post<Task>(`/tasks/${id}/submit_result/`, { result }),
  acceptResult: (id: number) => api.post<Task>(`/tasks/${id}/accept_result/`),
  returnResult: (id: number, comment: string) => api.post<Task>(`/tasks/${id}/return_result/`, { comment }),
  create: (data: {
    assignee: number;
    document?: number | null;
    title: string;
    description?: string;
    priority?: string;
    due_date?: string;
  }) => api.post<Task>('/tasks/', data),
};