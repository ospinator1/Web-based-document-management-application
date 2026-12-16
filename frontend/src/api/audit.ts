import { api } from './client';

export interface AuditLog {
  id: number;
  user: number;
  user_name: string;
  action: string;
  object_type: string;
  object_id: number | null;
  details: any;
  created_at: string;
}

export const auditApi = {
  getAll: (params?: any) => api.get<AuditLog[]>('/audit-logs/', { params }),
};