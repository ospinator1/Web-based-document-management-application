import React from 'react';
import { Link } from 'react-router-dom';
import '../App.css';

export const NotFoundPage: React.FC = () => (
  <div className="container error-page">
    <h1>404</h1>
    <p>Запрашиваемая страница не существует или была перемещена.</p>
    <Link to="/dashboard" className="btn btn-primary">Вернуться на главную</Link>
  </div>
);