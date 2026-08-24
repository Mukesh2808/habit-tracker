import axios from 'axios';

/**
 * Axios instance pre-configured for the API.
 * Automatically attaches the JWT Bearer token from localStorage.
 * Intercepts 401 responses and clears the token (forces re-login).
 */
const apiClient = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

// Attach token to every request
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401: clear token (session expired or invalid)
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      // Let each call handle the 401 individually; AuthContext will redirect
    }
    return Promise.reject(error);
  }
);

export default apiClient;
