import { api } from './client';

export interface DepartmentRef {
  id: number;
  name: string;
}

export interface Document {
  id: number;
  title: string;
  description: string;
  owner?: number;
  owner_name: string;
  target_department?: DepartmentRef | number | null;
  target_department_name?: string | null;
  document_type?: number | null;
  document_type_name?: string | null;
  status?: string;
  version?: number;
  review_deadline?: string | null;
  created_at: string;
  updated_at?: string;
  original_filename?: string;
  rejection_comment?: string;
  registration_number?: string;
  registration_date?: string | null;
}

export interface DocumentVersion {
  id: number;
  version: number;
  title: string;
  description: string;
  original_filename: string;
  created_at: string;
  created_by: number;
  created_by_name: string;
}

export interface ApprovalRoute {
  id: number;
  approver: number;
  approver_name: string;
  order: number;
  status: string;
  comment: string;
  decided_at: string | null;
}

export const documentApi = {
  getAll: () => api.get<Document[]>('/documents/'),
  getById: (id: number) => api.get<Document>(`/documents/${id}/`),
  getVersions: (id: number) => api.get<DocumentVersion[]>(`/documents/${id}/versions/`),
  getApprovalRoutes: (id: number) => api.get<ApprovalRoute[]>(`/documents/${id}/approval_routes/`),

  create: async (
    title: string,
    description: string,
    targetDepartmentId: number | null,
    file?: File | null,
    reviewDeadline?: string | null,
    documentType?: number | null
  ): Promise<Document> => {
    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    if (targetDepartmentId !== null && targetDepartmentId !== undefined) {
      formData.append('target_department', String(targetDepartmentId));
    }
    if (reviewDeadline) formData.append('review_deadline', reviewDeadline);
    if (documentType) formData.append('document_type', String(documentType));
    if (file) formData.append('file', file);
    const response = await api.post<Document>('/documents/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  update: async (id: number, data: Partial<Document>): Promise<Document> => {
    const response = await api.patch<Document>(`/documents/${id}/`, data);
    return response.data;
  },

  changeStatus: async (id: number, status: string): Promise<Document> => {
    const response = await api.post<Document>(`/documents/${id}/change_status/`, { status });
    return response.data;
  },

  submitForApproval: async (id: number): Promise<Document> => {
    const response = await api.post<Document>(`/documents/${id}/submit_for_approval/`);
    return response.data;
  },

  approve: async (id: number, comment: string): Promise<ApprovalRoute> => {
    const response = await api.post<ApprovalRoute>(`/documents/${id}/approve/`, { comment });
    return response.data;
  },

  reject: async (id: number, comment: string): Promise<Document> => {
    const response = await api.post<Document>(`/documents/${id}/reject/`, { comment });
    return response.data;
  },

  archive: async (id: number): Promise<Document> => {
    const response = await api.post<Document>(`/documents/${id}/archive/`);
    return response.data;
  },

  assignExecutors: async (id: number, executors: any[], dueDate?: string): Promise<any> => {
    const response = await api.post(`/documents/${id}/assign_executors/`, { executors, due_date: dueDate });
    return response.data;
  },

  delete: (id: number) => api.delete(`/documents/${id}/`),

  getDownloadUrl: (id: number): string => {
    return `${api.defaults.baseURL}/documents/${id}/download/`;
  },

  downloadFile: async (id: number): Promise<Blob> => {
    const response = await api.get(`/documents/${id}/download/`, {
      responseType: 'blob',
    });
    return response.data;
  },
};