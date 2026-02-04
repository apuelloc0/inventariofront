import axios from 'axios';

// Configuración base para conectarse a tu Backend local
const api = axios.create({
  baseURL: 'http://localhost:3000/api',
});

// Interceptor: Agrega el token automáticamente a cada petición si existe
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;