// API service — thin axios wrapper with JWT auth header.

import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
});

// Attach token to every request
api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem('wcl_token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

// Auto-logout on 401 (expired/invalid token) except during login attempts
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config?.url?.includes('/auth/')) {
      localStorage.removeItem('wcl_token');
      if (!location.pathname.startsWith('/login') && !location.pathname.startsWith('/register')) {
        location.href = '/login';
      }
    }
    return Promise.reject(err);
  },
);

export function apiError(err) {
  return err?.response?.data?.error || err?.message || 'Something went wrong';
}

export default api;
