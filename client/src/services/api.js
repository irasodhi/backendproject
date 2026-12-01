/**
 * CampusFind React API Client
 * Wraps REST endpoints for authentication, reports, claims, and notifications.
 */

// When running on Vite dev server (:5173), call backend on :5000 directly;
// otherwise use relative /api path (works on :5000 production build & Vercel).
const isViteDev = typeof window !== 'undefined' && window.location.port === '5173';
const API_BASE = isViteDev ? 'http://localhost:5000/api' : '/api';

export function getToken() {
  return localStorage.getItem('campusfind_token') || null;
}

export function setToken(token) {
  localStorage.setItem('campusfind_token', token);
}

export function clearToken() {
  localStorage.removeItem('campusfind_token');
}

async function apiRequest(endpoint, method = 'GET', body = null, requiresAuth = false) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  } else if (requiresAuth) {
    throw new Error('Not authenticated. Please sign in.');
  }

  const config = { method, headers };
  if (body && method !== 'GET') {
    config.body = JSON.stringify(body);
  }

  const controller = new AbortController();
  const timeoutMs = body ? 12000 : 8000;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  config.signal = controller.signal;

  try {
    const res = await fetch(`${API_BASE}${endpoint}`, config);
    clearTimeout(timeoutId);

    const rawText = await res.text();
    let data = null;

    if (rawText && rawText.trim().length > 0) {
      try {
        data = JSON.parse(rawText);
      } catch {
        // Non-JSON response
      }
    }

    if (!res.ok) {
      const errMsg = data?.message || `Request failed with status ${res.status}`;
      throw new Error(errMsg);
    }

    return data || { success: true };
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      throw new Error(`Server request timed out after ${timeoutMs / 1000}s.`);
    }
    if (
      err.message.includes('Unexpected end of JSON') ||
      (err.name === 'TypeError' && err.message.includes('fetch'))
    ) {
      throw new Error('Cannot connect to MongoDB backend. Is `npm start` running on port 5000?');
    }
    throw err;
  }
}

export const AuthAPI = {
  async signup(username, useremail, userpassword, contactPhone = '') {
    const data = await apiRequest('/auth/signup', 'POST', {
      username,
      useremail,
      userpassword,
      contactPhone,
    });
    if (data.token) setToken(data.token);
    return data;
  },

  async login(useremail, userpassword) {
    const data = await apiRequest('/auth/login', 'POST', { useremail, userpassword });
    if (data.token) setToken(data.token);
    return data;
  },

  async getMe() {
    return await apiRequest('/auth/me', 'GET', null, true);
  },

  async updateProfile(updates) {
    return await apiRequest('/auth/profile', 'PUT', updates, true);
  },

  async getUsers() {
    return await apiRequest('/auth/users', 'GET', null, false);
  },

  async createUser(userData) {
    return await apiRequest('/auth/users', 'POST', userData, true);
  },

  async updateUserRole(id, role) {
    return await apiRequest(`/auth/users/${id}/role`, 'PUT', { role }, true);
  },

  async deleteUser(id) {
    return await apiRequest(`/auth/users/${id}`, 'DELETE', null, true);
  },

  logout() {
    clearToken();
    localStorage.removeItem('current_user');
    localStorage.removeItem('isLoggedIn');
  },
};

export const ReportsAPI = {
  async getAll(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return await apiRequest(`/reports${params ? '?' + params : ''}`);
  },

  async getStats() {
    return await apiRequest('/reports/stats');
  },

  async getMine() {
    return await apiRequest('/reports/my', 'GET', null, true);
  },

  async getById(id) {
    return await apiRequest(`/reports/${id}`);
  },

  async create(reportData) {
    return await apiRequest('/reports', 'POST', reportData, false);
  },

  async update(id, updates) {
    return await apiRequest(`/reports/${id}`, 'PUT', updates, true);
  },

  async delete(id) {
    return await apiRequest(`/reports/${id}`, 'DELETE', null, true);
  },
};

export const ClaimsAPI = {
  async getAll() {
    return await apiRequest('/claims/all', 'GET', null, false);
  },

  async getMyClaims(email = '') {
    const q = email ? `?email=${encodeURIComponent(email)}` : '';
    return await apiRequest(`/claims${q}`, 'GET', null, false);
  },

  async getById(claimId) {
    return await apiRequest(`/claims/${claimId}`, 'GET', null, false);
  },

  async create(claimData) {
    return await apiRequest('/claims', 'POST', claimData, false);
  },

  async updateStatus(claimId, updates) {
    return await apiRequest(`/claims/${claimId}/status`, 'PUT', updates, false);
  },

  async sendMessage(claimId, text, type = 'text') {
    return await apiRequest(`/claims/${claimId}/messages`, 'POST', { text, type }, false);
  },

  async deleteClaim(claimId) {
    return await apiRequest(`/claims/${claimId}`, 'DELETE', null, true);
  },
};

export const NotificationsAPI = {
  async getAll(email = '') {
    const q = email ? `?email=${encodeURIComponent(email)}` : '';
    return await apiRequest(`/notifications${q}`, 'GET', null, false);
  },

  async create(notifData) {
    return await apiRequest('/notifications', 'POST', notifData, false);
  },

  async markAllRead(email = '') {
    const q = email ? `?email=${encodeURIComponent(email)}` : '';
    return await apiRequest(`/notifications/read-all${q}`, 'PUT', null, false);
  },

  async clearAll(email = '') {
    const q = email ? `?email=${encodeURIComponent(email)}` : '';
    return await apiRequest(`/notifications/clear${q}`, 'DELETE', null, false);
  },

  async deleteOne(id) {
    return await apiRequest(`/notifications/${id}`, 'DELETE', null, false);
  },
};
