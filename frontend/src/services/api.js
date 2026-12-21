import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('tradeflow_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('tradeflow_token');
    }
    return Promise.reject(error);
  }
);

export const getAttachmentUrl = (attachmentId) => {
  const token = localStorage.getItem('tradeflow_token');
  return `${baseURL}/uploads/${attachmentId}${token ? `?token=${token}` : ''}`;
};

export const getGoalAttachmentUrl = (attachmentId) => {
  const token = localStorage.getItem('tradeflow_token');
  return `${baseURL}/uploads/goal/${attachmentId}${token ? `?token=${token}` : ''}`;
};

export default api;
