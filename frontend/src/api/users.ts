import { api } from './client';

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  role_display: string;
  department: number | null;
  department_name: string;
  position: string;
  is_blocked: boolean;
  block_reason: string;
}

export const userApi = {
  getMe: () => api.get<User>('/users/me/'),
  getAll: () => api.get<User[]>('/users/'),
  getById: (id: number) => api.get<User>(`/users/${id}/`),
  block: (id: number, reason: string) => api.post(`/users/${id}/block/`, { reason }),
  unblock: (id: number) => api.post(`/users/${id}/unblock/`),
  logout: () => api.post('/logout/'),
};