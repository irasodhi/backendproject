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
                <span className="small text-muted text-uppercase fw-bold">Recovered / Returned</span>
                <div className="fs-2 fw-bold text-primary">{stats.totalReturned || 0}</div>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="card p-3 border-0 shadow-sm rounded-4" style={{ background: '#ffffff', borderLeft: '4px solid #8b5cf6' }}>
                <span className="small text-muted text-uppercase fw-bold">Claims &amp; Users</span>
                <div className="fs-2 fw-bold text-dark">
                  {claims.length} <span className="fs-6 fw-normal text-muted">/ {users.length}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Section Tabs + Search + Category Filter Pills */}
          <div className="card p-3 mb-4 border-0 shadow-sm rounded-4" style={{ background: '#ffffff' }}>
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-3">
              {/* Management Tabs */}
              <div className="d-flex gap-2 flex-wrap">
                <button
                  className={`btn btn-sm rounded-pill px-3 fw-semibold ${activeTab === 'reports' ? 'btn-dark' : 'btn-outline-secondary'}`}
                  onClick={() => setActiveTab('reports')}
                >
                  <i className="bi bi-box-seam me-1"></i>Reports ({reports.length})
                </button>
                <button
                  className={`btn btn-sm rounded-pill px-3 fw-semibold ${activeTab === 'claims' ? 'btn-dark' : 'btn-outline-secondary'}`}
                  onClick={() => setActiveTab('claims')}
                >
                  <i className="bi bi-patch-check me-1"></i>Claims ({claims.length})
                </button>
                <button
                  className={`btn btn-sm rounded-pill px-3 fw-semibold ${activeTab === 'users' ? 'btn-dark' : 'btn-outline-secondary'}`}
                  onClick={() => setActiveTab('users')}
                >
                  <i className="bi bi-people me-1"></i>Users ({users.length})
                </button>
              </div>

              <div className="d-flex align-items-center gap-2 flex-wrap">
                <div className="input-group input-group-sm" style={{ minWidth: '260px' }}>
                  <span className="input-group-text bg-light border-0"><i className="bi bi-search text-muted"></i></span>
                  <input
                    type="text"
                    className="form-control bg-light border-0 py-2"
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
                <button className="btn btn-sm btn-outline-dark rounded-pill px-3" onClick={loadAll}>
                  <i className="bi bi-arrow-clockwise me-1"></i>Refresh
                </button>
              </div>
            </div>

            {/* Category & Type / Role Filter Pills (No Dropdowns) */}
            {activeTab !== 'users' ? (
              <div className="d-flex flex-wrap align-items-center gap-2 pt-2 border-top">
                <span className="extra-small text-uppercase fw-bold text-muted me-1">Category:</span>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    className={`btn btn-sm rounded-pill px-3 py-1 ${
                      selectedCategory === cat ? 'btn-success' : 'btn-light text-dark border'
                    }`}
                    onClick={() => setSelectedCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
                <span className="vr mx-1"></span>
                <span className="extra-small text-uppercase fw-bold text-muted me-1">Type:</span>
                {['All', 'Lost', 'Found'].map((t) => (
                  <button
                    key={t}
                    className={`btn btn-sm rounded-pill px-3 py-1 ${
                      selectedType === t ? 'btn-dark' : 'btn-light text-dark border'
                    }`}
                    onClick={() => setSelectedType(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            ) : (
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-2 border-top">
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <span className="extra-small text-uppercase fw-bold text-muted me-1">Role:</span>
                  {['All', 'Admin', 'User'].map((r) => (
                    <button
                      key={r}
                      className={`btn btn-sm rounded-pill px-3 py-1 ${
                        selectedRole === r ? 'btn-dark' : 'btn-light text-dark border'
                      }`}
                      onClick={() => setSelectedRole(r)}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <button
                  className={`btn btn-sm rounded-pill px-3 fw-semibold ${showAddUser ? 'btn-outline-secondary' : 'btn-success'}`}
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
            <div className="card p-4 mb-4 border-0 shadow-sm rounded-4" style={{ background: '#ffffff' }}>
              <h6 className="fw-bold text-dark mb-3">
                <i className="bi bi-person-plus text-success me-2"></i>Create New Account
              </h6>
              {addUserError && (
                <div className="alert alert-danger py-2 small rounded-3">{addUserError}</div>
              )}
              <form onSubmit={handleCreateUser}>
                <div className="row g-3">
                  <div className="col-md-3">
                    <label className="form-label extra-small text-uppercase fw-bold text-muted">Full Name</label>
                    <input
                      type="text"
                      className="form-control form-control-sm bg-light border-0 py-2"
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
                      className="form-control form-control-sm bg-light border-0 py-2"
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
                      className="form-control form-control-sm bg-light border-0 py-2"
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
                      className="form-control form-control-sm bg-light border-0 py-2"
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
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary rounded-pill px-3"
                    onClick={() => setShowAddUser(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-sm btn-success rounded-pill px-4"
                    disabled={creatingUser}
                  >
                    {creatingUser ? 'Creating...' : 'Create Account'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Content Table */}
          <div className="card p-3 border-0 shadow-sm rounded-4" style={{ background: '#ffffff' }}>
            <div className="table-responsive">
              {loading ? (
                <div className="text-center py-5">
                  <div className="spinner-border text-success" role="status"></div>
                </div>
              ) : activeTab === 'reports' ? (
                <table className="table table-hover align-middle mb-0">
                  <thead>
                    <tr className="extra-small text-uppercase text-muted border-bottom">
                      <th>Type</th>
                      <th>Item &amp; Category</th>
                      <th>Reporter</th>
                      <th>Location &amp; Date</th>
                      <th>Status</th>
                      <th className="text-end">Recover / Actions</th>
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
                        return (
                          <tr key={reportId}>
                            <td>
                              <span className={`badge rounded-pill ${report.type === 'lost' ? 'bg-danger' : 'bg-success'}`}>
                                {report.type?.toUpperCase()}
                              </span>
                            </td>
                            <td>
                              <strong className="text-dark d-block">{report.itemName}</strong>
                              <span className="badge bg-light text-dark border me-1">{report.category || 'Other'}</span>
                              {report.color && <span className="extra-small text-muted">{report.color}</span>}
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
                              <span className={`badge rounded-pill px-3 py-2 ${REPORT_STATUS_BADGE[status] || 'bg-secondary text-white'}`}>
                                {status}
                              </span>
                            </td>
                            <td className="text-end">
                              <div className="d-inline-flex gap-2">
                                {status !== 'Verified' && status !== 'Returned' && (
                                  <button
                                    className="btn btn-sm btn-outline-primary rounded-pill px-3"
                                    onClick={() => handleUpdateReportStatus(reportId, 'Verified')}
                                    title="Verify report"
                                  >
                                    <i className="bi bi-check2 me-1"></i>Verify
                                  </button>
                                )}
                                {status !== 'Returned' && (
                                  <button
                                    className="btn btn-sm btn-success rounded-pill px-3"
                                    onClick={() => handleUpdateReportStatus(reportId, 'Returned')}
                                    title="Mark item as recovered / returned"
                                  >
                                    <i className="bi bi-box-arrow-in-down-left me-1"></i>Recover
                                  </button>
                                )}
                                <button
                                  className="btn btn-sm btn-outline-danger rounded-pill px-3"
                                  onClick={() => handleDeleteReport(reportId)}
                                  title="Delete report"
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
              ) : activeTab === 'claims' ? (
                <table className="table table-hover align-middle mb-0">
                  <thead>
                    <tr className="extra-small text-uppercase text-muted border-bottom">
                      <th>Claim &amp; Category</th>
                      <th>Claimant</th>
                      <th>Owner / Finder</th>
                      <th>Proof</th>
                      <th>Status</th>
                      <th className="text-end">Recover / Actions</th>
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
                        return (
                          <tr key={claim._id || claim.claimId}>
                            <td>
                              <strong className="text-dark d-block">{claim.itemName || 'Item Claim'}</strong>
                              <span className="badge bg-light text-dark border me-1">{cat}</span>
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
                              <span className={`badge rounded-pill px-3 py-2 ${getClaimStatusBadge(claim.status)}`}>
                                {claim.status}
                              </span>
                            </td>
                            <td className="text-end">
                              <div className="d-inline-flex gap-2">
                                {!isReturned && !isRejected && (
                                  <button
                                    className="btn btn-sm btn-outline-primary rounded-pill px-3"
                                    onClick={() => handleUpdateClaimStatus(claim, 'Approved')}
                                  >
                                    Approve
                                  </button>
                                )}
                                {!isReturned && (
                                  <button
                                    className="btn btn-sm btn-success rounded-pill px-3"
                                    onClick={() => handleUpdateClaimStatus(claim, 'Returned')}
                                    title="Mark claim and item recovered"
                                  >
                                    <i className="bi bi-check-circle me-1"></i>Recover
                                  </button>
                                )}
                                {!isRejected && !isReturned && (
                                  <button
                                    className="btn btn-sm btn-outline-warning text-dark rounded-pill px-3"
                                    onClick={() => handleUpdateClaimStatus(claim, 'Rejected')}
                                  >
                                    Reject
                                  </button>
                                )}
                                <button
                                  className="btn btn-sm btn-outline-danger rounded-pill px-3"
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
                    <tr className="extra-small text-uppercase text-muted border-bottom">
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
                              <span className={`badge rounded-pill px-3 py-2 ${u.role === 'admin' ? 'bg-dark text-white' : 'bg-light text-dark border'}`}>
                                {u.role?.toUpperCase()}
                              </span>
                            </td>
                            <td className="text-end">
                              <div className="d-inline-flex gap-2">
                                <button
                                  className={`btn btn-sm rounded-pill px-3 ${u.role === 'admin' ? 'btn-outline-secondary' : 'btn-outline-primary'}`}
                                  onClick={() => handleToggleUserRole(u)}
                                  disabled={isSelf}
                                  title={isSelf ? 'Cannot change your own role' : 'Toggle admin/user privilege'}
                                >
                                  {u.role === 'admin' ? 'Set User' : 'Make Admin'}
                                </button>
                                <button
                                  className="btn btn-sm btn-outline-danger rounded-pill px-3"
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
        </div>
      </main>
    </div>
  );
}
