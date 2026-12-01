import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

const client = axios.create({ baseURL: API_URL });

// Admin token is kept in memory only (module-level variable), not
// localStorage/sessionStorage. This limits the blast radius of an XSS bug:
// a token in localStorage is trivially exfiltrated by any injected script
// and survives page reloads/tabs indefinitely; an in-memory token dies
// when the tab closes and requires an active JS context to read.
// Trade-off: the admin has to log in again after a full page reload.
let adminToken = null;

export function setAdminToken(token) {
  adminToken = token;
}

export function getAdminToken() {
  return adminToken;
}

client.interceptors.request.use((config) => {
  if (adminToken) {
    config.headers['x-admin-token'] = adminToken;
  }
  return config;
});

export default client;
