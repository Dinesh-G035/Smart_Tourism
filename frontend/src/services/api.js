import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('smart_tourism_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for unified error responses
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Optionally handle session expiration
    if (error.response && error.response.status === 401) {
      const currentPath = window.location.pathname;
      if (
        !currentPath.includes('/login') &&
        !currentPath.includes('/register') &&
        (currentPath.includes('/dashboard') ||
          currentPath.includes('/admin') ||
          currentPath.includes('/favorites') ||
          currentPath.includes('/profile'))
      ) {
        localStorage.removeItem('smart_tourism_token');
        localStorage.removeItem('smart_tourism_user');
        window.location.href = '/login?expired=true';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
