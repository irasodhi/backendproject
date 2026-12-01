import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ReportsAPI, ClaimsAPI, AuthAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';

/* ── Animated count-up hook ───────────────────────────────────────────── */
function useCountUp(target, dur = 900) {
  const [val, setVal] = useState(0);
  const ref = useRef(null);
  useEffect(() => {
    if (!target) { setVal(0); return; }
    let n = 0;
    const step = Math.max(1, Math.ceil(target / (dur / 25)));
    ref.current = setInterval(() => {
      n += step;
      if (n >= target) { setVal(target); clearInterval(ref.current); } else setVal(n);
    }, 25);
    return () => clearInterval(ref.current);
  }, [target, dur]);
  return val;
}

const REPORT_STATUS_STYLE = {
  Searching: { bg: '#fef3c7', color: '#92400e', border: '#fde68a' },
  Active:    { bg: '#dbeafe', color: '#1e40af', border: '#bfdbfe' },
  Verified:  { bg: '#cffafe', color: '#155e75', border: '#a5f3fc' },
  Claimed:   { bg: '#f3e8ff', color: '#6b21a8', border: '#e9d5ff' },
  Returned:  { bg: '#d1fae5', color: '#065f46', border: '#a7f3d0' },
};

function getClaimStatusStyle(status = '') {
  const s = status.toLowerCase();
  if (s.includes('returned')) return { bg: '#d1fae5', color: '#065f46', border: '#a7f3d0' };
  if (s.includes('approved') || s.includes('confirmed')) return { bg: '#dbeafe', color: '#1e40af', border: '#bfdbfe' };
  if (s.includes('rejected')) return { bg: '#fee2e2', color: '#991b1b', border: '#fecaca' };
  return { bg: '#fef3c7', color: '#92400e', border: '#fde68a' };
}

const REPORT_PIE_COLORS = ['#ef4444', '#10b981', '#3b82f6'];
const CATEGORY_PIE_COLORS = ['#059669', '#0ea5e9', '#8b5cf6', '#f59e0b', '#ec4899', '#14b8a6', '#6366f1', '#84cc16'];

function PieTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0];
  return (
    <div style={{
      background: '#041512',
      color: '#fff',
      border: '1px solid rgba(52,211,153,0.45)',
      borderRadius: 10,
      padding: '8px 14px',
      boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
    }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: '#6ee7b7' }}>{d.name}</div>
      <div style={{ fontSize: 12, marginTop: 2 }}>{d.value} item{d.value !== 1 ? 's' : ''}</div>
    </div>
  );
}

export default function Admin() {
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('reports');
  const [reports, setReports] = useState([]);
  const [claims, setClaims] = useState([]);
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({ totalLost: 0, totalFound: 0, totalReturned: 0 });
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedType, setSelectedType] = useState('All');
  const [selectedRole, setSelectedRole] = useState('All');
  const [loading, setLoading] = useState(true);
  const [showAddUser, setShowAddUser] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [addUserError, setAddUserError] = useState('');
  const [newUser, setNewUser] = useState({
    username: '',
    useremail: '',
    userpassword: '',
    contactPhone: '',
    role: 'user',
  });

  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [rRes, sRes, cRes, uRes] = await Promise.allSettled([
        ReportsAPI.getAll({ limit: 200 }),
        ReportsAPI.getStats(),
        ClaimsAPI.getAll(),
        AuthAPI.getUsers(),
      ]);
      if (rRes.status === 'fulfilled' && rRes.value.reports) setReports(rRes.value.reports);
      if (sRes.status === 'fulfilled' && sRes.value.stats) setStats(sRes.value.stats);
      if (cRes.status === 'fulfilled' && cRes.value.claims) setClaims(cRes.value.claims);
      if (uRes.status === 'fulfilled' && uRes.value.users) setUsers(uRes.value.users);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Map reportId -> category for enriching claims
  const reportCategoryById = useMemo(() => {
    const map = {};
    reports.forEach((r) => {
      if (r.id) map[r.id] = r.category || 'Other';
      if (r._id) map[r._id] = r.category || 'Other';
    });
    return map;
  }, [reports]);

  // Unique categories
  const categories = useMemo(() => {
    const set = new Set(['All']);
    reports.forEach((r) => { if (r.category) set.add(r.category); });
    return Array.from(set);
  }, [reports]);

  // ── Pie Chart Data ─────────────────────────────────────────────────
  const reportBreakdownPie = useMemo(() => [
    { name: 'Lost', value: stats.totalLost || reports.filter((r) => r.type === 'lost').length },
    { name: 'Found', value: stats.totalFound || reports.filter((r) => r.type === 'found').length },
    { name: 'Returned', value: stats.totalReturned || reports.filter((r) => r.status === 'Returned').length },
  ].filter((d) => d.value > 0), [stats, reports]);

  const categoryPieData = useMemo(() => {
    const counts = {};
    reports.forEach((r) => {
      const c = r.category || 'Other';
      counts[c] = (counts[c] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [reports]);

  // ── Animated KPI numbers ───────────────────────────────────────────
  const animLost = useCountUp(stats.totalLost || 0);
  const animFound = useCountUp(stats.totalFound || 0);
  const animReturned = useCountUp(stats.totalReturned || 0);
  const animClaims = useCountUp(claims.length);

  // ── Report Actions ─────────────────────────────────────────────────
  const handleDeleteReport = async (id) => {
    if (!window.confirm('Are you sure you want to remove this item report from campus inventory?')) return;
    try {
      await ReportsAPI.delete(id);
      setReports((prev) => prev.filter((r) => (r._id || r.id) !== id));
    } catch (err) {
      alert(err.message || 'Failed to delete report.');
    }
  };

  // ── Claim Actions ──────────────────────────────────────────────────
  const handleUpdateClaimStatus = async (claim, status) => {
    try {
      await ClaimsAPI.updateStatus(claim.claimId, { status });
      await loadAll();
    } catch (err) {
      alert(err.message || 'Failed to update claim.');
    }
  };

  const handleDeleteClaim = async (claimId) => {
    if (!window.confirm('Are you sure you want to delete this claim?')) return;
    try {
      await ClaimsAPI.deleteClaim(claimId);
      setClaims((prev) => prev.filter((c) => c.claimId !== claimId));
    } catch (err) {
      alert(err.message || 'Failed to delete claim.');
    }
  };

  // ── User Actions ───────────────────────────────────────────────────
  const handleToggleUserRole = async (u) => {
    const nextRole = u.role === 'admin' ? 'user' : 'admin';
    try {
      await AuthAPI.updateUserRole(u._id, nextRole);
      setUsers((prev) => prev.map((item) => (item._id === u._id ? { ...item, role: nextRole } : item)));
    } catch (err) {
      alert(err.message || 'Failed to update user role.');
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Delete user ${u.username} (${u.useremail})?`)) return;
    try {
      await AuthAPI.deleteUser(u._id);
      setUsers((prev) => prev.filter((item) => item._id !== u._id));
    } catch (err) {
      alert(err.message || 'Failed to delete user.');
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setAddUserError('');
    setCreatingUser(true);
    try {
      const res = await AuthAPI.createUser(newUser);
      if (res.user) setUsers((prev) => [res.user, ...prev]);
      setNewUser({ username: '', useremail: '', userpassword: '', contactPhone: '', role: 'user' });
      setShowAddUser(false);
    } catch (err) {
      setAddUserError(err.message || 'Failed to create account.');
    } finally {
      setCreatingUser(false);
    }
  };

  // ── Filtered Lists ─────────────────────────────────────────────────
  const filteredReports = reports.filter((r) => {
    if (selectedCategory !== 'All' && (r.category || 'Other') !== selectedCategory) return false;
    if (selectedType !== 'All' && r.type !== selectedType.toLowerCase()) return false;
    if (!searchTerm) return true;
    const s = searchTerm.toLowerCase();
    return (
      (r.itemName || '').toLowerCase().includes(s) ||
      (r.zone || '').toLowerCase().includes(s) ||
      (r.category || '').toLowerCase().includes(s) ||
      (r.postedBy || '').toLowerCase().includes(s) ||
      (r.postedByEmail || '').toLowerCase().includes(s)
    );
  });

  const filteredClaims = claims.filter((c) => {
    const cat = reportCategoryById[c.reportId] || reportCategoryById[c.itemId] || '';
    if (selectedCategory !== 'All' && cat !== selectedCategory) return false;
    if (selectedType !== 'All' && (c.reportType || '').toLowerCase() !== selectedType.toLowerCase()) return false;
    if (!searchTerm) return true;
    const s = searchTerm.toLowerCase();
    return (
      (c.claimId || '').toLowerCase().includes(s) ||
      (c.itemName || '').toLowerCase().includes(s) ||
      (c.claimantName || '').toLowerCase().includes(s) ||
      (c.claimantEmail || '').toLowerCase().includes(s) ||
      (c.ownerName || '').toLowerCase().includes(s) ||
      (c.ownerEmail || '').toLowerCase().includes(s) ||
      (c.status || '').toLowerCase().includes(s) ||
      cat.toLowerCase().includes(s)
    );
  });

  const filteredUsers = users.filter((u) => {
    if (selectedRole !== 'All' && u.role !== selectedRole.toLowerCase()) return false;
    if (!searchTerm) return true;
    const s = searchTerm.toLowerCase();
    return (
      (u.username || '').toLowerCase().includes(s) ||
      (u.useremail || '').toLowerCase().includes(s) ||
      (u.contactPhone || '').toLowerCase().includes(s) ||
      (u.role || '').toLowerCase().includes(s)
    );
  });

  return (
    <div style={{ background: 'linear-gradient(160deg, #d1fae5 0%, #ecfdf5 45%, #a7f3d0 100%)', minHeight: '100vh', paddingBottom: 56 }}>
      <style>{`
        @keyframes aFadeUp { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
        .a-card {
          background: linear-gradient(180deg, #ffffff 0%, #f0fdf4 100%);
          border: 1.5px solid #6ee7b7;
          box-shadow: 0 8px 24px rgba(5, 150, 105, 0.08);
          transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.25s ease, border-color 0.25s ease;
        }
        .a-card:hover {
          transform: translateY(-4px);
          border-color: #059669;
          box-shadow: 0 18px 36px rgba(5, 150, 105, 0.18);
        }
        .a-stat-card {
          background: rgba(255, 255, 255, 0.08);
          backdrop-filter: blur(8px);
          border: 1px solid rgba(52, 211, 153, 0.25);
          transition: transform 0.22s ease, background 0.22s ease;
        }
        .a-stat-card:hover {
          transform: translateY(-3px);
          background: rgba(255, 255, 255, 0.14);
        }
        .a-pill { transition: transform 0.16s ease, box-shadow 0.16s ease; }
        .a-pill:hover { transform: translateY(-1.5px); }
      `}</style>

      {/* Dark-Emerald Hero Header */}
      <header
        style={{
          background: 'linear-gradient(135deg, #031510 0%, #064e3b 55%, #047857 100%)',
          padding: '28px 0 26px',
          color: '#fff',
          position: 'relative',
          overflow: 'hidden',
          borderBottom: '1px solid rgba(52, 211, 153, 0.25)',
        }}
      >
        <div style={{ position: 'absolute', top: -70, right: -50, width: 220, height: 220, borderRadius: '50%', background: 'rgba(16, 185, 129, 0.15)', filter: 'blur(24px)' }} />
        <div className="container position-relative" style={{ zIndex: 2 }}>
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
            <div>
              <span
                className="badge rounded-pill px-3 py-1 mb-2 d-inline-flex align-items-center gap-1.5"
                style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#6ee7b7', border: '1px solid rgba(52, 211, 153, 0.4)', fontSize: 11, fontWeight: 700 }}
              >
                <i className="bi bi-shield-lock-fill"></i> CAMPUS ADMINISTRATION PORTAL
              </span>
              <h2 className="fw-bold text-white mb-1" style={{ fontFamily: "'Sora',sans-serif" }}>
                Security &amp; Inventory Console
              </h2>
              <p className="mb-0 small" style={{ color: 'rgba(236, 253, 245, 0.72)' }}>
                Monitor campus analytics, moderate reports &amp; claims, and manage user accounts.
              </p>
            </div>
            <button
              className="btn btn-sm rounded-pill px-3.5 py-2 fw-bold a-pill"
              onClick={loadAll}
              style={{ background: '#10b981', color: '#fff', border: 'none', boxShadow: '0 4px 14px rgba(16,185,129,0.35)' }}
            >
              <i className="bi bi-arrow-clockwise me-1.5"></i>Refresh Data
            </button>
          </div>

          {/* 4 Glassmorphic Stat Cards */}
          <div className="row g-3">
            {[
              { label: 'Lost Reports', value: animLost, icon: 'bi-exclamation-triangle-fill', color: '#f87171', bg: 'rgba(239,68,68,0.18)' },
              { label: 'Found Reports', value: animFound, icon: 'bi-check-circle-fill', color: '#34d399', bg: 'rgba(16,185,129,0.2)' },
              { label: 'Returned Items', value: animReturned, icon: 'bi-box-arrow-in-down-left', color: '#60a5fa', bg: 'rgba(59,130,246,0.2)' },
              { label: 'Claims / Users', value: `${animClaims} / ${users.length}`, icon: 'bi-people-fill', color: '#c084fc', bg: 'rgba(168,85,247,0.2)' },
            ].map((s, idx) => (
              <div key={s.label} className="col-6 col-md-3" style={{ animation: `aFadeUp 0.35s ease ${idx * 0.06}s both` }}>
                <div className="rounded-4 p-3 d-flex align-items-center gap-3 a-stat-card">
                  <div
                    className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                    style={{ width: 44, height: 44, background: s.bg, color: s.color, fontSize: 19 }}
                  >
                    <i className={`bi ${s.icon}`}></i>
                  </div>
                  <div>
                    <div className="fs-4 fw-bold text-white lh-1" style={{ fontFamily: "'Sora',sans-serif" }}>{s.value}</div>
                    <div style={{ fontSize: 11, color: 'rgba(236,253,245,0.72)', fontWeight: 600, marginTop: 4 }}>{s.label}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </header>

      <main className="container mt-4">
        {/* Analytics Pie Charts Row */}
        <div className="row g-3 mb-4" style={{ animation: 'aFadeUp 0.35s ease both' }}>
          <div className="col-lg-6">
            <div className="rounded-4 p-4 a-card h-100">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <div>
                  <h6 className="fw-bold text-dark mb-0" style={{ fontFamily: "'Sora',sans-serif" }}>
                    <i className="bi bi-pie-chart-fill text-success me-2"></i>Reports &amp; Recovery Breakdown
                  </h6>
                  <small className="text-muted">Lost vs Found vs Returned ratio</small>
                </div>
                <span className="badge rounded-pill" style={{ background: '#d1fae5', color: '#065f46', fontSize: 11 }}>
                  {reports.length} Total
                </span>
              </div>

              {reportBreakdownPie.length > 0 ? (
                <ResponsiveContainer width="100%" height={230}>
                  <PieChart>
                    <Pie
                      data={reportBreakdownPie}
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={88}
