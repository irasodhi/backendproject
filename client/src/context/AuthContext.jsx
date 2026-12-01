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

  const signup = async (name, email, password, phone) => {
    const cleanEmail = email.toLowerCase().trim();
    const res = await AuthAPI.signup(name, cleanEmail, password, phone);
    if (res.success && res.user) {
      const token = res.token || getToken();
      setUser(res.user);
      localStorage.setItem('current_user', JSON.stringify(res.user));
      localStorage.setItem('isLoggedIn', 'true');
      upsertSavedAccount(res.user, token);
      return res;
    }
    throw new Error(res.message || 'Signup failed.');
  };

  const switchAccount = (email) => {
    const targetEmail = (email || '').toLowerCase().trim();
    const found = accounts.find((a) => a.user?.useremail?.toLowerCase().trim() === targetEmail);
    if (!found) return null;
    setToken(found.token);
    localStorage.setItem('current_user', JSON.stringify(found.user));
    localStorage.setItem('isLoggedIn', 'true');
    setUser(found.user);
    return found.user;
  };

  const logout = () => {
    const activeEmail = user?.useremail?.toLowerCase().trim();
    const remaining = accounts.filter((a) => a.user?.useremail?.toLowerCase().trim() !== activeEmail);
    setAccounts(remaining);
    saveAccountsList(remaining);

    if (remaining.length > 0) {
      const next = remaining[0];
      setToken(next.token);
      localStorage.setItem('current_user', JSON.stringify(next.user));
      localStorage.setItem('isLoggedIn', 'true');
      setUser(next.user);
    } else {
      AuthAPI.logout();
      setUser(null);
    }
  };

  const logoutAll = () => {
    setAccounts([]);
    localStorage.removeItem(ACCOUNTS_KEY);
    AuthAPI.logout();
    setUser(null);
  };

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('current_user', JSON.stringify(updatedUser));
    const token = getToken();
    if (token) upsertSavedAccount(updatedUser, token);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        accounts,
        loading,
        isAuthenticated: !!user,
        login,
        signup,
        switchAccount,
        logout,
        logoutAll,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
