import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { DashboardPage } from './pages/DashboardPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { DocumentDetailPage } from './pages/DocumentDetailPage';
import { MyTasksPage } from './pages/MyTasksPage';
import { AssignedTasksPage } from './pages/AssignedTasksPage';
import { CreateTaskPage } from './pages/CreateTaskPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminDashboardPage } from './pages/DashboardAdmin';
import { EmployeesPage } from './pages/EmployeesPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { ArchivePage } from './pages/ArchivePage'

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/login" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/documents/:id" element={<DocumentDetailPage />} />
          <Route path="/tasks" element={<MyTasksPage />} />
          <Route path="/tasks/assigned" element={<AssignedTasksPage />} />
          <Route path="/tasks/create" element={<CreateTaskPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/employees" element={<EmployeesPage />} />
          <Route path="/audit-log" element={<AuditLogPage />} />
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/archive" element={<ArchivePage />} />
          <Route
            path="*"
            element={
              <div className="container">
                <h1>404</h1>
                <a href="/dashboard">На главную</a>
              </div>
            }
          />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;