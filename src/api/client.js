import axios from 'axios';

// VITE_API_URL is set in Render's environment variables for the real
// deployed backend; falls back to localhost for local development, so
// nothing changes about how you run this on your own laptop.
const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
});

// Attach the saved token (if any) to every request automatically, so
// pages built later (Employees, Run Payroll, etc.) don't each need to
// remember to do this themselves.
client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// If the server ever rejects our token — expired or otherwise invalid — clear
// it and send the person back to login. This only fires in response to a real
// 401 from the backend, so it never logs someone out for being idle; it just
// stops them from being stuck mid-session with a token that no longer works.
client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && window.location.pathname !== '/login') {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default client;