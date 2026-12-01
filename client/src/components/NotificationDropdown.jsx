import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { NotificationsAPI } from '../services/api';

export default function NotificationDropdown() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!user?.useremail) return;
    loadNotifs();
    const interval = setInterval(loadNotifs, 10000);
    return () => clearInterval(interval);
  }, [user?.useremail]);

  const loadNotifs = async () => {
    try {
      const email = user?.useremail || '';
      const res = await NotificationsAPI.getAll(email);
      if (res.success && Array.isArray(res.notifications)) {
        setNotifications(res.notifications);
      }
    } catch {
      // Local fallback
    }
  };

  const handleClearAll = async (e) => {
    e.stopPropagation();
    try {
      await NotificationsAPI.clearAll(user?.useremail || '');
      setNotifications([]);
    } catch (err) {
      console.error(err);
    }
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  return (
    <div className="dropdown position-relative">
      <button
        className="nav-bell-link btn btn-link p-0 position-relative text-white"
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        title="Notifications"
        style={{ fontSize: '1.25rem', color: '#e2fbf1' }}
      >
        <i className="bi bi-bell-fill"></i>
        {unreadCount > 0 && (
          <span
            className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger"
            style={{ fontSize: '0.65rem' }}
          >
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          className="dropdown-menu dropdown-menu-end show shadow-lg border-0 p-0 position-absolute"
          style={{
            minWidth: '320px',
            maxWidth: '380px',
            right: 0,
            marginTop: '10px',
            background: 'rgba(7, 34, 28, 0.98)',
            border: '1px solid rgba(0, 230, 118, 0.25)',
            borderRadius: '16px',
            backdropFilter: 'blur(16px)',
            zIndex: 1050,
          }}
        >
          <div
            className="d-flex align-items-center justify-content-between p-3 border-bottom"
            style={{ borderColor: 'rgba(0, 230, 118, 0.15)' }}
          >
            <div className="d-flex align-items-center gap-2">
              <i className="bi bi-bell-fill" style={{ color: 'var(--emerald-primary)' }}></i>
              <strong className="text-white" style={{ fontSize: '0.9rem' }}>
                Notifications
              </strong>
            </div>
            <div className="d-flex align-items-center gap-2">
              <span
                className="badge rounded-pill"
                style={{
                  background: 'rgba(0, 230, 118, 0.2)',
                  color: 'var(--emerald-primary)',
                  fontSize: '0.7rem',
                }}
              >
                {unreadCount} New
              </span>
              {notifications.length > 0 && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-light rounded-pill py-0 px-2"
                  style={{ fontSize: '0.7rem' }}
                  onClick={handleClearAll}
                >
                  <i className="bi bi-trash3 me-1"></i>Clear
                </button>
              )}
            </div>
          </div>

          <div style={{ maxHeight: '320px', overflowY: 'auto' }}>
            {notifications.length === 0 ? (
              <div className="text-center py-4 text-muted small">
                <i className="bi bi-bell-slash fs-4 d-block mb-1 opacity-50"></i>
                No notifications right now
              </div>
            ) : (
              notifications.map((item, idx) => (
                <div
                  key={item._id || item.id || idx}
                  className="p-3 border-bottom border-dark text-start"
                  style={{ background: item.isRead ? 'transparent' : 'rgba(0, 230, 118, 0.05)' }}
                >
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="badge bg-secondary text-uppercase" style={{ fontSize: '0.65rem' }}>
                      {item.type || 'Alert'}
                    </span>
                    <span className="text-muted" style={{ fontSize: '0.7rem' }}>
                      {item.timestamp ? new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Now'}
                    </span>
                  </div>
                  <div className="text-white small fw-medium">{item.message || item.text}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

