import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ReportsAPI, ClaimsAPI, AuthAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  PieChart, Pie, Cell, Sector, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';

function renderActivePieSlice(props) {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
  return (
    <g style={{ cursor: 'pointer' }}>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={innerRadius}
        outerRadius={outerRadius + 10}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
        stroke="#ffffff"
        strokeWidth={2}
      />
      <Sector
        cx={cx}
        cy={cy}
        startAngle={startAngle}
        endAngle={endAngle}
        innerRadius={outerRadius + 13}
        outerRadius={outerRadius + 17}
        fill={fill}
        opacity={0.45}
      />
    </g>
  );
}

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
  const [activePieIndex, setActivePieIndex] = useState(0);
  const [activeCatIndex, setActiveCatIndex] = useState(0);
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
        {/* Analytics Solid Pie Charts Row */}
        <div className="row g-3 mb-4" style={{ animation: 'aFadeUp 0.35s ease both' }}>
          <div className="col-lg-6">
            <div className="rounded-4 p-4 a-card h-100">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <div>
                  <h6 className="fw-bold text-dark mb-0" style={{ fontFamily: "'Sora',sans-serif" }}>
                    <i className="bi bi-pie-chart-fill text-success me-2"></i>Reports &amp; Recovery Breakdown
                  </h6>
                  <small className="text-muted">Click or hover a slice to inspect</small>
                </div>
                <span className="badge rounded-pill" style={{ background: '#d1fae5', color: '#065f46', fontSize: 11 }}>
                  {reportBreakdownPie[activePieIndex]
                    ? `${reportBreakdownPie[activePieIndex].name}: ${reportBreakdownPie[activePieIndex].value}`
                    : `${reports.length} Total`}
                </span>
              </div>

              {reportBreakdownPie.length > 0 ? (
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart margin={{ top: 20, right: 20, bottom: 5, left: 20 }}>
                    <Pie
                      data={reportBreakdownPie}
                      cx="50%"
                      cy="52%"
                      innerRadius={0}
                      outerRadius={70}
                      dataKey="value"
                      stroke="#ffffff"
                      strokeWidth={2}
                      activeIndex={activePieIndex}
                      activeShape={renderActivePieSlice}
                      onMouseEnter={(_, index) => setActivePieIndex(index)}
                      onClick={(_, index) => setActivePieIndex(index)}
                      animationDuration={900}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {reportBreakdownPie.map((_, i) => (
                        <Cell key={i} fill={REPORT_PIE_COLORS[i % REPORT_PIE_COLORS.length]} style={{ cursor: 'pointer' }} />
                      ))}
                    </Pie>
                    <Tooltip content={<PieTooltip />} />
                    <Legend iconType="circle" iconSize={9} wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-center py-5 text-muted small">No report data available yet.</div>
              )}
            </div>
          </div>

          <div className="col-lg-6">
            <div className="rounded-4 p-4 a-card h-100">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <div>
                  <h6 className="fw-bold text-dark mb-0" style={{ fontFamily: "'Sora',sans-serif" }}>
                    <i className="bi bi-tags-fill text-success me-2"></i>Category Distribution
                  </h6>
                  <small className="text-muted">Click a slice to filter reports by category</small>
                </div>
                <span className="badge rounded-pill" style={{ background: '#d1fae5', color: '#065f46', fontSize: 11 }}>
                  {categoryPieData[activeCatIndex]
                    ? `${categoryPieData[activeCatIndex].name}: ${categoryPieData[activeCatIndex].value}`
                    : `${categoryPieData.length} Categories`}
                </span>
              </div>

              {categoryPieData.length > 0 ? (
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart margin={{ top: 20, right: 20, bottom: 5, left: 20 }}>
                    <Pie
                      data={categoryPieData}
                      cx="50%"
                      cy="52%"
                      innerRadius={0}
                      outerRadius={74}
                      dataKey="value"
                      stroke="#ffffff"
                      strokeWidth={2}
                      activeIndex={activeCatIndex}
                      activeShape={renderActivePieSlice}
                      onMouseEnter={(_, index) => setActiveCatIndex(index)}
                      onClick={(entry, index) => {
                        setActiveCatIndex(index);
                        if (entry?.name) {
                          setActiveTab('reports');
                          setSelectedCategory(entry.name);
                        }
                      }}
                      animationDuration={900}
                    >
                      {categoryPieData.map((_, i) => (
                        <Cell key={i} fill={CATEGORY_PIE_COLORS[i % CATEGORY_PIE_COLORS.length]} style={{ cursor: 'pointer' }} />
                      ))}
                    </Pie>
                    <Tooltip content={<PieTooltip />} />
                    <Legend iconType="circle" iconSize={9} wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-center py-5 text-muted small">No category data available yet.</div>
              )}
            </div>
          </div>
        </div>

        {/* Systemic Recovery Flowchart */}
        <div className="rounded-4 p-4 mb-4 a-card" style={{ animation: 'aFadeUp 0.4s ease both' }}>
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
            <div>
              <h6 className="fw-bold text-dark mb-0" style={{ fontFamily: "'Sora',sans-serif" }}>
                <i className="bi bi-diagram-3-fill text-success me-2"></i>Systemic Campus Recovery Flowchart
              </h6>
              <small className="text-muted">End-to-end live workflow — click any stage to jump to its records</small>
            </div>
            <span className="badge rounded-pill" style={{ background: '#064e3b', color: '#6ee7b7', fontSize: 11 }}>
              Live Pipeline
            </span>
          </div>

          <div className="d-flex flex-column flex-lg-row align-items-stretch align-items-lg-center justify-content-between gap-2">
            {[
              {
                step: '01',
                title: 'Reports Filed',
                count: reports.length,
                sub: `${stats.totalLost || 0} Lost • ${stats.totalFound || 0} Found`,
                icon: 'bi-file-earmark-plus-fill',
                accent: '#059669',
                tab: 'reports',
              },
              {
                step: '02',
                title: 'Active Searching',
                count: reports.filter((r) => !['returned', 'closed'].includes((r.status || '').toLowerCase())).length,
                sub: 'Indexed in Match Engine',
                icon: 'bi-cpu-fill',
                accent: '#0d9488',
                tab: 'reports',
              },
              {
                step: '03',
                title: 'Claims Submitted',
                count: claims.length,
                sub: 'Proof under review',
                icon: 'bi-shield-lock-fill',
                accent: '#0284c7',
                tab: 'claims',
              },
              {
                step: '04',
                title: 'Approved / Meeting',
                count: claims.filter((c) => {
                  const s = (c.status || '').toLowerCase();
                  return s.includes('approved') || s.includes('confirmed');
                }).length,
                sub: 'Handover scheduled',
                icon: 'bi-calendar2-check-fill',
                accent: '#7c3aed',
                tab: 'claims',
              },
              {
                step: '05',
                title: 'Returned',
                count: claims.filter((c) => (c.status || '').toLowerCase().includes('returned')).length || stats.totalReturned || 0,
                sub: 'Completed handovers',
                icon: 'bi-check-circle-fill',
                accent: '#16a34a',
                tab: 'claims',
              },
            ].map((node, idx, arr) => (
              <React.Fragment key={node.step}>
                <div
                  onClick={() => setActiveTab(node.tab)}
                  className="flex-fill rounded-4 p-3 a-pill"
                  style={{
                    background: '#ffffff',
                    border: `1.5px solid ${node.accent}40`,
                    boxShadow: '0 4px 12px rgba(5,150,105,0.06)',
                    cursor: 'pointer',
                    minWidth: 0,
                  }}
                >
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <span
                      className="badge rounded-pill fw-bold"
                      style={{ background: `${node.accent}18`, color: node.accent, fontSize: 10 }}
                    >
                      STEP {node.step}
                    </span>
                    <i className={`bi ${node.icon}`} style={{ color: node.accent, fontSize: 17 }}></i>
                  </div>
                  <div className="fs-4 fw-bold text-dark lh-1 mb-1" style={{ fontFamily: "'Sora',sans-serif" }}>
                    {node.count}
                  </div>
                  <div className="small fw-bold text-dark text-truncate">{node.title}</div>
                  <div className="text-muted text-truncate" style={{ fontSize: 11 }}>{node.sub}</div>
                </div>

                {idx < arr.length - 1 && (
                  <div className="text-center text-success flex-shrink-0 px-1" style={{ fontSize: 20 }}>
                    <i className="bi bi-arrow-right-circle-fill d-none d-lg-inline"></i>
                    <i className="bi bi-arrow-down-circle-fill d-inline d-lg-none"></i>
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Section Tabs + Search + Pill Filters */}
        <div className="rounded-4 p-3 p-md-4 mb-4 a-card">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-3">
            <div className="d-flex gap-2 flex-wrap">
              {[
                { id: 'reports', icon: 'bi-box-seam', label: `Reports (${reports.length})` },
                { id: 'claims', icon: 'bi-patch-check', label: `Claims (${claims.length})` },
                { id: 'users', icon: 'bi-people', label: `Users (${users.length})` },
              ].map((t) => {
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    className="btn btn-sm rounded-pill px-3.5 py-2 fw-semibold a-pill"
                    onClick={() => setActiveTab(t.id)}
                    style={{
                      background: active ? '#064e3b' : '#ecfdf5',
                      color: active ? '#fff' : '#065f46',
                      border: active ? '1px solid #064e3b' : '1px solid #a7f3d0',
                    }}
                  >
                    <i className={`bi ${t.icon} me-1.5`}></i>{t.label}
                  </button>
                );
              })}
            </div>

            <div className="input-group input-group-sm" style={{ maxWidth: 320 }}>
              <span className="input-group-text border-0 ps-3" style={{ background: '#ecfdf5' }}>
                <i className="bi bi-search text-success"></i>
              </span>
              <input
                type="text"
                className="form-control border-0 py-2"
                style={{ background: '#ecfdf5' }}
                placeholder={
                  activeTab === 'reports'
                    ? 'Search item, zone, category, reporter...'
                    : activeTab === 'claims'
                    ? 'Search claim ID, item, claimant, owner...'
                    : 'Search name, email, phone, role...'
                }
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          {/* Pill Filters (No Dropdowns) */}
          {activeTab !== 'users' ? (
            <div className="d-flex flex-wrap align-items-center gap-2 pt-3 border-top border-success-subtle">
              <span className="extra-small text-uppercase fw-bold text-success me-1">Category:</span>
              {categories.map((cat) => (
                <button
                  key={cat}
                  className="btn btn-sm rounded-pill px-3 py-1 a-pill fw-medium"
                  onClick={() => setSelectedCategory(cat)}
                  style={{
                    fontSize: 12,
                    background: selectedCategory === cat ? '#059669' : '#fff',
                    color: selectedCategory === cat ? '#fff' : '#065f46',
                    border: selectedCategory === cat ? '1px solid #059669' : '1px solid #a7f3d0',
                  }}
                >
                  {cat}
                </button>
              ))}
              <span className="vr mx-1"></span>
              <span className="extra-small text-uppercase fw-bold text-success me-1">Type:</span>
              {['All', 'Lost', 'Found'].map((t) => (
                <button
                  key={t}
                  className="btn btn-sm rounded-pill px-3 py-1 a-pill fw-medium"
                  onClick={() => setSelectedType(t)}
                  style={{
                    fontSize: 12,
                    background: selectedType === t ? '#0f172a' : '#fff',
                    color: selectedType === t ? '#fff' : '#334155',
                    border: selectedType === t ? '1px solid #0f172a' : '1px solid #cbd5e1',
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
          ) : (
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-3 border-top border-success-subtle">
              <div className="d-flex flex-wrap align-items-center gap-2">
                <span className="extra-small text-uppercase fw-bold text-success me-1">Role:</span>
                {['All', 'Admin', 'User'].map((r) => (
                  <button
                    key={r}
                    className="btn btn-sm rounded-pill px-3 py-1 a-pill fw-medium"
                    onClick={() => setSelectedRole(r)}
                    style={{
                      fontSize: 12,
                      background: selectedRole === r ? '#064e3b' : '#fff',
                      color: selectedRole === r ? '#fff' : '#065f46',
                      border: selectedRole === r ? '1px solid #064e3b' : '1px solid #a7f3d0',
                    }}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <button
                className={`btn btn-sm rounded-pill px-3.5 py-1.5 fw-semibold a-pill ${showAddUser ? 'btn-outline-secondary' : 'btn-success'}`}
                onClick={() => {
                  setShowAddUser((prev) => !prev);
                  setAddUserError('');
                }}
              >
                <i className={`bi ${showAddUser ? 'bi-x-lg' : 'bi-person-plus-fill'} me-1`}></i>
                {showAddUser ? 'Close Form' : 'Add Account'}
              </button>
            </div>
          )}
        </div>

        {/* Add Account Inline Form */}
        {activeTab === 'users' && showAddUser && (
          <div className="rounded-4 p-4 mb-4 a-card" style={{ animation: 'aFadeUp 0.25s ease both' }}>
            <h6 className="fw-bold text-dark mb-3">
              <i className="bi bi-person-plus text-success me-2"></i>Create New Account
            </h6>
            {addUserError && <div className="alert alert-danger py-2 small rounded-3">{addUserError}</div>}
            <form onSubmit={handleCreateUser}>
              <div className="row g-3">
                <div className="col-md-3">
                  <label className="form-label extra-small text-uppercase fw-bold text-muted">Full Name</label>
                  <input
                    type="text"
                    className="form-control form-control-sm border-0 py-2"
                    style={{ background: '#ecfdf5' }}
                    placeholder="e.g. Vanya Sodhi"
                    required
                    minLength={2}
                    value={newUser.username}
                    onChange={(e) => setNewUser((p) => ({ ...p, username: e.target.value }))}
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label extra-small text-uppercase fw-bold text-muted">Email</label>
                  <input
                    type="email"
                    className="form-control form-control-sm border-0 py-2"
                    style={{ background: '#ecfdf5' }}
                    placeholder="user@gmail.com"
                    required
                    value={newUser.useremail}
                    onChange={(e) => setNewUser((p) => ({ ...p, useremail: e.target.value }))}
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label extra-small text-uppercase fw-bold text-muted">Password</label>
                  <input
                    type="password"
                    className="form-control form-control-sm border-0 py-2"
                    style={{ background: '#ecfdf5' }}
                    placeholder="Min 6 chars"
                    required
                    minLength={6}
                    value={newUser.userpassword}
                    onChange={(e) => setNewUser((p) => ({ ...p, userpassword: e.target.value }))}
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label extra-small text-uppercase fw-bold text-muted">Phone</label>
                  <input
                    type="text"
                    className="form-control form-control-sm border-0 py-2"
                    style={{ background: '#ecfdf5' }}
                    placeholder="+91 98..."
                    value={newUser.contactPhone}
                    onChange={(e) => setNewUser((p) => ({ ...p, contactPhone: e.target.value }))}
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label extra-small text-uppercase fw-bold text-muted d-block">Privilege</label>
                  <div className="d-flex gap-2">
                    {['user', 'admin'].map((r) => (
                      <button
                        key={r}
                        type="button"
                        className={`btn btn-sm rounded-pill px-3 py-1 flex-fill text-capitalize ${
                          newUser.role === r ? 'btn-dark' : 'btn-light text-dark border'
                        }`}
                        onClick={() => setNewUser((p) => ({ ...p, role: r }))}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="d-flex justify-content-end gap-2 mt-3">
                <button type="button" className="btn btn-sm btn-outline-secondary rounded-pill px-3" onClick={() => setShowAddUser(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-sm btn-success rounded-pill px-4" disabled={creatingUser}>
                  {creatingUser ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Data Table */}
        <div className="rounded-4 p-3 p-md-4 a-card">
          <div className="table-responsive">
            {loading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-success" role="status"></div>
              </div>
            ) : activeTab === 'reports' ? (
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr className="extra-small text-uppercase text-success border-bottom border-success-subtle">
                    <th>Type</th>
                    <th>Item &amp; Photo</th>
                    <th>Reporter</th>
                    <th>Location &amp; Date</th>
                    <th>Status</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredReports.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center py-4 text-muted">
                        No reports found matching your criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredReports.map((report) => {
                      const reportId = report._id || report.id;
                      const status = report.status || 'Searching';
                      const st = REPORT_STATUS_STYLE[status] || { bg: '#f1f5f9', color: '#475569', border: '#e2e8f0' };
                      return (
                        <tr key={reportId}>
                          <td>
                            <span className={`badge rounded-pill ${report.type === 'lost' ? 'bg-danger' : 'bg-success'}`}>
                              {report.type?.toUpperCase()}
                            </span>
                          </td>
                          <td>
                            <div className="d-flex align-items-center gap-2.5">
                              {report.image ? (
                                <img
                                  src={report.image}
                                  alt={report.itemName}
                                  style={{ width: 42, height: 42, borderRadius: 10, objectFit: 'cover', border: '1px solid #a7f3d0', flexShrink: 0 }}
                                />
                              ) : (
                                <div
                                  className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0"
                                  style={{ width: 42, height: 42, background: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0' }}
                                >
                                  <i className="bi bi-box-seam"></i>
                                </div>
                              )}
                              <div>
                                <strong className="text-dark d-block">{report.itemName}</strong>
                                <span className="badge bg-white text-dark border me-1">{report.category || 'Other'}</span>
                                {report.color && <span className="extra-small text-muted">{report.color}</span>}
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="small text-dark">{report.postedBy || 'Student'}</div>
                            <span className="extra-small text-muted">{report.postedByEmail || '—'}</span>
                          </td>
                          <td>
                            <div className="small text-dark">{report.zone || '—'}</div>
                            <span className="extra-small text-muted">{report.date}</span>
                          </td>
                          <td>
                            <span
                              className="badge rounded-pill px-3 py-1.5 fw-semibold"
                              style={{ background: st.bg, color: st.color, border: `1px solid ${st.border}` }}
                            >
                              {status}
                            </span>
                          </td>
                          <td className="text-end">
                            <button
                              className="btn btn-sm btn-outline-danger rounded-pill px-3 a-pill"
                              onClick={() => handleDeleteReport(reportId)}
                              title="Delete report"
                            >
                              <i className="bi bi-trash3 me-1"></i>Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            ) : activeTab === 'claims' ? (
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr className="extra-small text-uppercase text-success border-bottom border-success-subtle">
                    <th>Claim &amp; Category</th>
                    <th>Claimant</th>
                    <th>Owner / Finder</th>
                    <th>Proof</th>
                    <th>Status</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredClaims.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center py-4 text-muted">
                        No claims found matching your criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredClaims.map((claim) => {
                      const cat = reportCategoryById[claim.reportId] || reportCategoryById[claim.itemId] || 'Other';
                      const isReturned = (claim.status || '').toLowerCase().includes('returned');
                      const isRejected = (claim.status || '').toLowerCase().includes('rejected');
                      const st = getClaimStatusStyle(claim.status);
                      return (
                        <tr key={claim._id || claim.claimId}>
                          <td>
                            <strong className="text-dark d-block">{claim.itemName || 'Item Claim'}</strong>
                            <span className="badge bg-white text-dark border me-1">{cat}</span>
                            <span className="extra-small text-muted">{claim.claimId}</span>
                          </td>
                          <td>
                            <div className="small text-dark">{claim.claimantName || claim.claimedBy}</div>
                            <span className="extra-small text-muted">{claim.claimantEmail || claim.claimedByEmail}</span>
                          </td>
                          <td>
                            <div className="small text-dark">{claim.ownerName || claim.reporter || '—'}</div>
                            <span className="extra-small text-muted">{claim.ownerEmail || claim.reporterEmail || '—'}</span>
                          </td>
                          <td style={{ maxWidth: '220px' }}>
                            <span className="small text-muted d-block text-truncate" title={claim.proofDetails || claim.providedProof}>
                              {claim.proofDetails || claim.providedProof || '—'}
                            </span>
                          </td>
                          <td>
                            <span
                              className="badge rounded-pill px-3 py-1.5 fw-semibold"
                              style={{ background: st.bg, color: st.color, border: `1px solid ${st.border}` }}
                            >
                              {claim.status}
                            </span>
                          </td>
                          <td className="text-end">
                            <div className="d-inline-flex gap-2">
                              {!isReturned && !isRejected && (
                                <button
                                  className="btn btn-sm btn-outline-primary rounded-pill px-3 a-pill"
                                  onClick={() => handleUpdateClaimStatus(claim, 'Approved')}
                                >
                                  Approve
                                </button>
                              )}
                              {!isRejected && !isReturned && (
                                <button
                                  className="btn btn-sm btn-outline-warning text-dark rounded-pill px-3 a-pill"
                                  onClick={() => handleUpdateClaimStatus(claim, 'Rejected')}
                                >
                                  Reject
                                </button>
                              )}
                              <button
                                className="btn btn-sm btn-outline-danger rounded-pill px-3 a-pill"
                                onClick={() => handleDeleteClaim(claim.claimId)}
                                title="Delete claim"
                              >
                                <i className="bi bi-trash3"></i>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            ) : (
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr className="extra-small text-uppercase text-success border-bottom border-success-subtle">
                    <th>User</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Role</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="text-center py-4 text-muted">
                        No users found matching your criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const isSelf = currentUser && (currentUser._id === u._id || currentUser.useremail === u.useremail);
                      return (
                        <tr key={u._id}>
                          <td>
                            <strong className="text-dark d-block">{u.username}</strong>
                            <span className="extra-small text-muted">
                              Joined {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}
                            </span>
                          </td>
                          <td className="small text-dark">{u.useremail}</td>
                          <td className="small text-muted">{u.contactPhone || '—'}</td>
                          <td>
                            <span className={`badge rounded-pill px-3 py-1.5 ${u.role === 'admin' ? 'bg-dark text-white' : 'bg-white text-dark border'}`}>
                              {u.role?.toUpperCase()}
                            </span>
                          </td>
                          <td className="text-end">
                            <div className="d-inline-flex gap-2">
                              <button
                                className={`btn btn-sm rounded-pill px-3 a-pill ${u.role === 'admin' ? 'btn-outline-secondary' : 'btn-outline-success'}`}
                                onClick={() => handleToggleUserRole(u)}
                                disabled={isSelf}
                                title={isSelf ? 'Cannot change your own role' : 'Toggle admin/user privilege'}
                              >
                                {u.role === 'admin' ? 'Set User' : 'Make Admin'}
                              </button>
                              <button
                                className="btn btn-sm btn-outline-danger rounded-pill px-3 a-pill"
                                onClick={() => handleDeleteUser(u)}
                                disabled={isSelf}
                                title={isSelf ? 'Cannot delete active admin' : 'Delete user'}
                              >
                                <i className="bi bi-trash3"></i>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
