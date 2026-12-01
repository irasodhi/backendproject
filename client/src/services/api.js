/**
 * CampusFind React API Client
 * Wraps REST endpoints for authentication, reports, claims, and notifications.
 */

// Always use relative /api path so Vite's dev-server proxy and production
// static serving both work correctly (no cross-origin issues).
const API_BASE = '/api';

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
