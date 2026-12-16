import { api } from './client';

export interface DashboardStats {
  by_dept: { name: string; count: number }[];
  by_status: { status: string; count: number }[];
}

export const analyticsApi = {
  getDashboard: () => api.get<DashboardStats>('/analytics/dashboard/'),
  generateReport: (fmt: 'pdf' | 'xlsx') => api.post(`/analytics/report/generate/${fmt}/`),
  downloadReport: async (fmt: 'pdf' | 'xlsx'): Promise<Blob> => {
    const response = await api.get(`/analytics/report/${fmt}/`, { responseType: 'blob' });
    return response.data;
  },
};