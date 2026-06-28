import axios, { AxiosError } from 'axios';

const API_URL = (import.meta.env.VITE_API_URL as string) || 'http://localhost:3001';

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Setup global response interceptor for session expiration
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response) {
      const status = error.response.status;

      // Handle session expiration
      if (status === 401) {
        // If not already on login, redirect to login page
        if (!window.location.pathname.endsWith('/login')) {
          window.location.href = '/login?expired=true';
        }
      }
    }
    return Promise.reject(error);
  }
);
