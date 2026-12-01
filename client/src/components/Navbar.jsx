import React, { useState, useEffect } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { NotificationsAPI } from '../services/api';

export default function Navbar() {
  const { user, accounts, isAuthenticated, switchAccount, logout, logoutAll } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [bellOpen, setBellOpen] = useState(false);

  const fetchNotifs = async () => {
    if (!user?.useremail) {
      setNotifications([]);
      return;
    }
    try {
      const res = await NotificationsAPI.getAll(user.useremail);
      if (res.success && Array.isArray(res.notifications)) {
        setNotifications(res.notifications);
      }
    } catch {}
  };

  useEffect(() => {
    fetchNotifs();
    if (!user?.useremail) return;
    const interval = setInterval(fetchNotifs, 5000);
    return () => clearInterval(interval);
  }, [user?.useremail]);

  const handleToggleBell = async () => {
    const nextOpen = !bellOpen;
    setBellOpen(nextOpen);
    if (nextOpen && user?.useremail) {
      await fetchNotifs();
      if (unreadCount > 0) {
        await NotificationsAPI.markAllRead(user.useremail).catch(() => {});
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      }
    }
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const handleClearAll = async (e) => {
    e.stopPropagation();
    try {
      await NotificationsAPI.clearAll(user?.useremail || '');
      setNotifications([]);
    } catch {}
  };

  const activeInitials = user?.username
    ? user.username.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase()
    : 'U';

  const otherAccounts = (accounts || []).filter(
    (a) => a.user?.useremail?.toLowerCase() !== user?.useremail?.toLowerCase()
  );

  const handleSwitchAccount = (email) => {
    const switched = switchAccount(email);
    if (switched) {
      const isAdmin = (switched.role || '').toLowerCase() === 'admin';
      navigate(isAdmin ? '/admin' : '/dashboard');
    }
  };

  return (
    <nav className="navbar navbar-expand-lg navbar-custom sticky-top" id="main-nav">
      <div className="container">
        <Link className="navbar-brand" to="/">
          <span className="brand-icon"><i className="bi bi-search-heart"></i></span>
          <span>Campus<span style={{ color: 'var(--emerald-primary)' }}>Find</span></span>
        </Link>
        <button
          className="navbar-toggler border-0 text-white"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#navbarContent"
          aria-controls="navbarContent"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <i className="bi bi-list fs-2 text-white"></i>
        </button>
        <div className="collapse navbar-collapse" id="navbarContent">
          <ul className="navbar-nav ms-auto mb-2 mb-lg-0 align-items-lg-center gap-1">
            <li className="nav-item">
              <NavLink className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} to="/">
                <i className="bi bi-house-door me-1"></i>Home
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} to="/report">
                <i className="bi bi-plus-circle me-1"></i>Report Item
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} to="/matches">
                <i className="bi bi-cpu me-1"></i>Match Engine
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} to="/dashboard">
                <i className="bi bi-speedometer2 me-1"></i>Dashboard
              </NavLink>
            </li>

            {/* Notification Center */}
            <li className="nav-item dropdown ms-lg-2 mt-2 mt-lg-0">
              <button
                className="nav-bell-link btn btn-link p-0 position-relative"
                type="button"
                id="navBellDropdown"
                onClick={handleToggleBell}
                title="Notifications"
              >
                <i className="bi bi-bell-fill"></i>
                {unreadCount > 0 && (
                  <span id="nav-notif-badge" className="notif-badge">
                    {unreadCount}
                  </span>
