import React, { useState, useEffect, useRef } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { NotificationsAPI } from '../services/api';

export default function Navbar() {
  const { user, accounts, isAuthenticated, switchAccount, logout, logoutAll } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [bellOpen, setBellOpen] = useState(false);
  const [bellHovered, setBellHovered] = useState(false);
  const bellRef = useRef(null);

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

  useEffect(() => {
    if (!bellOpen) return;
    const handleOutsideClick = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [bellOpen]);

  useEffect(() => {
    if (!bellOpen || bellHovered) return;
    const timer = setTimeout(() => {
      setBellOpen(false);
    }, 4500);
    return () => clearTimeout(timer);
  }, [bellOpen, bellHovered]);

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
            <li
              ref={bellRef}
              className="nav-item dropdown ms-lg-2 mt-2 mt-lg-0"
              onMouseEnter={() => setBellHovered(true)}
              onMouseLeave={() => setBellHovered(false)}
            >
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
                )}
              </button>

              {bellOpen && (
                <div
                  className="dropdown-menu dropdown-menu-end notif-flyout-dropdown shadow-lg border-0 p-0 show position-absolute"
                  style={{ right: 0, marginTop: '8px', zIndex: 1100 }}
                >
                  <div className="notif-dropdown-header d-flex align-items-center justify-content-between">
                    <div className="d-flex align-items-center gap-2.5 position-relative" style={{ zIndex: 2 }}>
                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center"
                        style={{
                          width: '32px',
                          height: '32px',
                          background: 'rgba(0,230,118,0.18)',
                          color: 'var(--emerald-primary)',
                          fontSize: '0.95rem',
                          boxShadow: '0 0 12px rgba(0,230,118,0.3)',
                        }}
                      >
                        <i className="bi bi-bell-fill"></i>
                      </div>
                      <div>
                        <h6
                          className="fw-bold mb-0 text-white"
                          style={{ fontFamily: "'Sora',sans-serif", fontSize: '0.92rem', letterSpacing: '-0.01em' }}
                        >
                          Notifications
                        </h6>
                        <span className="extra-small text-light opacity-75" style={{ fontSize: '0.7rem' }}>
                          Real-time Campus Alerts
                        </span>
                      </div>
                    </div>
                    <div className="d-flex align-items-center gap-2 position-relative" style={{ zIndex: 2 }}>
                      <span
                        id="nav-notif-unread-count"
                        className="badge rounded-pill"
                        style={{
                          background: 'rgba(0,230,118,0.2)',
                          color: 'var(--emerald-primary)',
                          border: '1px solid rgba(0,230,118,0.35)',
                          fontSize: '0.68rem',
                          padding: '0.35em 0.7em',
                        }}
                      >
                        {unreadCount} New
                      </span>
                      {notifications.length > 0 && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-light rounded-pill extra-small py-0.5 px-2 text-decoration-none"
                          onClick={handleClearAll}
                          title="Clear all notifications"
                          style={{ fontSize: '0.68rem', opacity: 0.85 }}
                        >
                          <i className="bi bi-trash3 me-1"></i>Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <div id="nav-notif-dropdown-list" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                    {notifications.length === 0 ? (
                      <div className="text-center py-5 px-4 notif-empty-state">
                        <div
                          className="rounded-circle d-inline-flex align-items-center justify-content-center mb-3"
                          style={{
                            width: '54px',
                            height: '54px',
                            background: 'rgba(0,230,118,0.12)',
                            color: '#059669',
                            boxShadow: '0 0 20px rgba(0,230,118,0.15)',
                          }}
                        >
                          <i className="bi bi-bell-slash fs-4"></i>
                        </div>
                        <h6 className="fw-bold text-dark mb-1" style={{ fontFamily: "'Sora',sans-serif", fontSize: '0.95rem' }}>
                          All Caught Up!
                        </h6>
                        <p className="extra-small text-muted mb-0" style={{ lineHeight: 1.4 }}>
                          No new notifications right now.
                        </p>
                      </div>
                    ) : (
                      notifications.map((n, i) => (
                        <div key={n.id || n._id || i} className={`notif-dropdown-item ${!n.isRead ? 'is-unread' : ''}`}>
                          <div className="d-flex align-items-start gap-2.5">
                            <div className="notif-item-icon-box" style={{ background: 'rgba(0,230,118,0.15)', color: 'var(--emerald-primary)' }}>
                              <i className="bi bi-bell-fill"></i>
                            </div>
                            <div className="flex-grow-1">
                              <div className="d-flex justify-content-between align-items-center mb-1">
                                <span className="badge rounded-pill" style={{ background: '#e0f2fe', color: '#0369a1', fontSize: '0.65rem' }}>
                                  {n.type || 'Alert'}
                                </span>
                                <span className="extra-small text-muted">{n.date || 'Just now'}</span>
                              </div>
                              <p className="small text-dark mb-0 fw-medium" style={{ fontSize: '0.82rem', lineHeight: 1.35 }}>
                                {n.message || n.text}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </li>

            {/* User display */}
            <li className="nav-item ms-lg-3 mt-2 mt-lg-0" id="nav-user-display">
              {isAuthenticated ? (
                <div className="dropdown">
                  <button
                    className="btn btn-sm btn-light dropdown-toggle border shadow-sm fw-bold text-dark px-3 rounded-pill d-flex align-items-center gap-2"
                    type="button"
                    data-bs-toggle="dropdown"
                    aria-expanded="false"
                  >
                    <span
                      className="rounded-circle d-flex align-items-center justify-content-center text-dark fw-bold"
                      style={{ width: '22px', height: '22px', fontSize: '0.65rem', background: 'var(--emerald-primary)', color: '#041512' }}
                    >
                      {activeInitials}
                    </span>
                    <span>{user?.username || 'Student'}</span>
                  </button>
                  <ul className="dropdown-menu dropdown-menu-end shadow-lg p-2 rounded-3 border" style={{ minWidth: '260px' }}>
                    <li className="px-3 py-2 rounded-3 mb-2" style={{ background: 'rgba(0,230,118,0.08)', border: '1px solid rgba(0,230,118,0.25)' }}>
                      <div className="d-flex align-items-center justify-content-between mb-1">
                        <small className="text-success text-uppercase extra-small fw-bold">
                          <i className="bi bi-check-circle-fill me-1"></i>Signed In
                        </small>
                        <span className="badge bg-success rounded-pill extra-small" style={{ fontSize: '0.6rem' }}>
                          Active
                        </span>
                      </div>
                      <strong className="text-dark small d-block text-truncate">{user?.username}</strong>
                      <span className="extra-small text-muted d-block text-truncate">{user?.useremail}</span>
                    </li>
                    <li>
                      <Link className="dropdown-item small rounded-2 py-2 fw-semibold" to="/dashboard">
                        <i className="bi bi-speedometer2 text-success me-2 fs-6"></i>My Dashboard
                      </Link>
                    </li>
                    {user?.role === 'admin' && (
                      <li>
                        <Link className="dropdown-item small rounded-2 py-2 fw-semibold" to="/admin">
                          <i className="bi bi-shield-lock text-primary me-2 fs-6"></i>Admin Console
                        </Link>
                      </li>
                    )}

                    {/* Switch Account Section */}
                    {otherAccounts.length > 0 && (
                      <>
                        <li><hr className="dropdown-divider my-2" /></li>
                        <li className="px-3 py-1">
                          <small className="text-muted text-uppercase extra-small fw-bold" style={{ fontSize: '0.65rem' }}>
                            Switch Account ({otherAccounts.length})
                          </small>
                        </li>
                        {otherAccounts.map((acc) => {
                          const initials = acc.user?.username
                            ? acc.user.username.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase()
                            : 'U';
                          return (
                            <li key={acc.user.useremail}>
                              <button
                                className="dropdown-item small rounded-2 py-2 d-flex align-items-center justify-content-between gap-2"
                                onClick={() => handleSwitchAccount(acc.user.useremail)}
                              >
                                <div className="d-flex align-items-center gap-2 text-truncate">
                                  <span
                                    className="rounded-circle d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
                                    style={{ width: '24px', height: '24px', fontSize: '0.65rem', background: '#e2e8f0', color: '#0f172a' }}
                                  >
                                    {initials}
                                  </span>
                                  <div className="text-truncate">
                                    <div className="fw-semibold text-dark text-truncate" style={{ fontSize: '0.8rem' }}>
                                      {acc.user.username}
                                    </div>
                                    <div className="extra-small text-muted text-truncate" style={{ fontSize: '0.68rem' }}>
                                      {acc.user.useremail}
                                    </div>
                                  </div>
                                </div>
                                {acc.user.role === 'admin' && (
                                  <span className="badge bg-dark rounded-pill" style={{ fontSize: '0.6rem' }}>Admin</span>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </>
                    )}

                    <li>
                      <Link
                        className="dropdown-item small rounded-2 py-2 fw-semibold text-primary d-flex align-items-center"
                        to="/login?addAccount=true"
                      >
                        <i className="bi bi-person-plus-fill text-primary me-2 fs-6"></i>Add Another Account
                      </Link>
                    </li>

                    <li><hr className="dropdown-divider my-2" /></li>
                    <li>
                      <button
                        className="dropdown-item small text-danger fw-semibold rounded-2 py-2 d-flex align-items-center"
                        onClick={() => {
                          const hadOthers = otherAccounts.length > 0;
                          logout();
                          if (!hadOthers) navigate('/login');
                        }}
                      >
                        <i className="bi bi-box-arrow-right text-danger me-2 fs-6"></i>
                        {otherAccounts.length > 0 ? 'Sign Out Current Account' : 'Sign Out'}
                      </button>
                    </li>
                    {otherAccounts.length > 0 && (
                      <li>
                        <button
                          className="dropdown-item small text-danger fw-semibold rounded-2 py-2 d-flex align-items-center"
                          onClick={() => {
                            logoutAll();
                            navigate('/login');
                          }}
                        >
                          <i className="bi bi-box-arrow-left text-danger me-2 fs-6"></i>Sign Out All Accounts
                        </button>
                      </li>
                    )}
                  </ul>
                </div>
              ) : (
                <Link className="btn btn-emerald-pill btn-arrow-slide py-2 px-3 fs-6" to="/login">
                  <span>Sign In</span> <i className="bi bi-arrow-right"></i>
                </Link>
              )}
            </li>
          </ul>
        </div>
      </div>
    </nav>
  );
}
