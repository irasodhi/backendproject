import React, { useState, useEffect, useMemo } from 'react';
import { ReportsAPI, ClaimsAPI, AuthAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const REPORT_STATUS_BADGE = {
  Searching: 'bg-warning text-dark',
  Active: 'bg-primary text-white',
  Verified: 'bg-info text-dark',
  Claimed: 'bg-secondary text-white',
  Returned: 'bg-success text-white',
};

function getClaimStatusBadge(status = '') {
  const s = status.toLowerCase();
  if (s.includes('returned') || s.includes('recovered')) return 'bg-success text-white';
  if (s.includes('approved') || s.includes('confirmed')) return 'bg-primary text-white';
  if (s.includes('rejected')) return 'bg-danger text-white';
  return 'bg-warning text-dark';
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
      if (rRes.status === 'fulfilled' && rRes.value.reports) {
        setReports(rRes.value.reports);
      }
      if (sRes.status === 'fulfilled' && sRes.value.stats) {
        setStats(sRes.value.stats);
      }
      if (cRes.status === 'fulfilled' && cRes.value.claims) {
        setClaims(cRes.value.claims);
      }
      if (uRes.status === 'fulfilled' && uRes.value.users) {
        setUsers(uRes.value.users);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Map reportId -> category for enriching claims with their report category
  const reportCategoryById = useMemo(() => {
    const map = {};
    reports.forEach((r) => {
      if (r.id) map[r.id] = r.category || 'Other';
      if (r._id) map[r._id] = r.category || 'Other';
    });
    return map;
  }, [reports]);

  // Unique categories across all reports
  const categories = useMemo(() => {
    const set = new Set(['All']);
    reports.forEach((r) => {
      if (r.category) set.add(r.category);
    });
    return Array.from(set);
  }, [reports]);

  // ── Report Actions ─────────────────────────────────────────────────
  const handleUpdateReportStatus = async (id, status) => {
    try {
      await ReportsAPI.update(id, { status });
      await loadAll();
    } catch (err) {
      alert(err.message || 'Failed to update status.');
    }
  };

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
      // When recovering/returning a claim, also mark its linked report Returned if found
      if (status === 'Returned') {
        const linkedReport = reports.find(
          (r) => r.id === claim.reportId || r._id === claim.reportId || r.id === claim.itemId
        );
        if (linkedReport && linkedReport.status !== 'Returned') {
          await ReportsAPI.update(linkedReport._id || linkedReport.id, { status: 'Returned' }).catch(() => {});
        }
      }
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
      if (res.user) {
        setUsers((prev) => [res.user, ...prev]);
      }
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
    <div>
      {/* Subpage Banner */}
      <section className="subpage-banner text-center">
        <div className="container">
          <div className="subpage-badge fade-in-up">
            <i className="bi bi-shield-lock-fill text-success"></i> Campus Administration Portal
          </div>
          <h1 className="subpage-title fade-in-up delay-1">Security &amp; Inventory Console</h1>
          <p className="subpage-subtitle mx-auto fade-in-up delay-2 text-white-50">
            Manage and recover reports by category, oversee claims, and control user privileges.
          </p>
        </div>
      </section>

      <main className="py-5" style={{ backgroundColor: 'var(--bg-main)' }}>
        <div className="container">
          {/* Quick Metrics */}
          <div className="row g-3 mb-4">
            <div className="col-6 col-md-3">
              <div className="card p-3 border-0 shadow-sm rounded-4" style={{ background: '#ffffff', borderLeft: '4px solid #ef4444' }}>
                <span className="small text-muted text-uppercase fw-bold">Lost Reports</span>
                <div className="fs-2 fw-bold text-danger">{stats.totalLost || 0}</div>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="card p-3 border-0 shadow-sm rounded-4" style={{ background: '#ffffff', borderLeft: '4px solid var(--emerald-primary)' }}>
                <span className="small text-muted text-uppercase fw-bold">Found Reports</span>
                <div className="fs-2 fw-bold text-success">{stats.totalFound || 0}</div>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="card p-3 border-0 shadow-sm rounded-4" style={{ background: '#ffffff', borderLeft: '4px solid #3b82f6' }}>
