import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Интерсептор: добавляет токен ко всем запросам
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
      console.log('Token attached:', token.substring(0, 20) + '...');
    } else {
      console.warn('No token in localStorage');
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Интерсептор: обработка 401 (истек токен)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      console.error('Token expired, redirecting to login...');
      localStorage.removeItem('access_token');
      window.location.href = 'http://localhost:8090/realms/ispm/protocol/openid-connect/auth?client_id=ispm-frontend&redirect_uri=' + encodeURIComponent(window.location.origin + '/dashboard') + '&response_type=code&scope=openid';
    }
    return Promise.reject(error);
  }
);