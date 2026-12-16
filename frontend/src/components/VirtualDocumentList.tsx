import React from 'react';
import { DocumentIcon } from './icons';
import type { Document } from '../api/documents';

interface VirtualDocumentListProps {
  documents: Document[];
  isLoading: boolean;
  getDocDeptName: (doc: Document) => string;
}

export const VirtualDocumentList: React.FC<VirtualDocumentListProps> = ({
  documents,
  isLoading,
  getDocDeptName,
}) => {
  if (isLoading) {
    return (
      <div className="loading-container">
        <div className="skeleton-list">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="skeleton-row" />
          ))}
        </div>
      </div>
    );
  }

  if (documents.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon">
          <DocumentIcon size={48} />
        </div>
        <div className="empty-text">Документы не найдены</div>
      </div>
    );
  }

  return (
    <div className="table-container">
      <table className="data-table">
        <thead>
          <tr>
            <th style={{ width: '50px' }}></th>
            <th>Наименование</th>
            <th>Автор</th>
            <th>Область видимости</th>
          </tr>
        </thead>
        <tbody>
          {documents.map((doc) => (
            <tr key={doc.id}>
              <td>
                <div className="virtual-row-icon">
                  <DocumentIcon size={18} />
                </div>
              </td>
              <td style={{ fontWeight: 500 }}>{doc.title}</td>
              <td style={{ color: 'var(--color-text-secondary)' }}>
                {doc.owner_name || 'Неизвестно'}
              </td>
              <td>
                {doc.target_department || doc.target_department_name ? (
                  <span className="badge badge-dept">
                    {getDocDeptName(doc)}
                  </span>
                ) : (
                  <span className="badge badge-public">Публичный</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};