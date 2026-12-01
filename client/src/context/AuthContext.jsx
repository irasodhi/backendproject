import React, { createContext, useContext, useState, useEffect } from 'react';
import { AuthAPI, getToken, setToken, clearToken } from '../services/api';

const AuthContext = createContext(null);
const ACCOUNTS_KEY = 'campusfind_accounts';

function loadSavedAccounts() {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAccountsList(list) {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('current_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [accounts, setAccounts] = useState(() => loadSavedAccounts());
  const [loading, setLoading] = useState(true);

  const upsertSavedAccount = (userObj, tokenStr) => {
    if (!userObj?.useremail || !tokenStr) return;
    const email = userObj.useremail.toLowerCase().trim();
    setAccounts((prev) => {
      const filtered = prev.filter((a) => a.user?.useremail?.toLowerCase().trim() !== email);
      const next = [{ user: userObj, token: tokenStr }, ...filtered];
      saveAccountsList(next);
      return next;
    });
  };

  useEffect(() => {
    async function verifyAuth() {
      const token = getToken();
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }
      try {
        const res = await AuthAPI.getMe();
        if (res.success && res.user) {
          setUser(res.user);
          localStorage.setItem('current_user', JSON.stringify(res.user));
          localStorage.setItem('isLoggedIn', 'true');
          upsertSavedAccount(res.user, token);
        } else {
          clearToken();
          setUser(null);
        }
      } catch (err) {
        console.warn('Auth verification failed:', err.message);
      } finally {
        setLoading(false);
      }
    }
    verifyAuth();
  }, []);

  const login = async (email, password) => {
    const cleanEmail = email.toLowerCase().trim();
    const res = await AuthAPI.login(cleanEmail, password);
    if (res.success && res.user) {
      const token = res.token || getToken();
      setUser(res.user);
      localStorage.setItem('current_user', JSON.stringify(res.user));
      localStorage.setItem('isLoggedIn', 'true');
      upsertSavedAccount(res.user, token);
      return res;
    }
    throw new Error(res.message || 'Login failed.');
  };

