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
