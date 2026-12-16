import React from 'react';
import { Link } from 'react-router-dom';
import '../App.css';

export const ForbiddenPage: React.FC = () => (
  <div className="container error-page">
    <h1>403</h1>
    <p>У вас недостаточно прав для доступа к этому ресурсу.</p>
    <Link to="/dashboard" className="btn btn-primary">Вернуться на главную</Link>
  </div>
);
