import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ReportsAPI, ClaimsAPI, NotificationsAPI } from '../services/api';
import ChatModal from '../components/ChatModal';
import QRPassModal from '../components/QRPassModal';
import QRScanModal from '../components/QRScanModal';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell,
} from 'recharts';

/* ── Animated count-up ───────────────────────────────────────────────── */
function useCountUp(target, dur = 900) {
  const [v, setV] = useState(0);
  const ref = useRef();
  useEffect(() => {
    if (!target) { setV(0); return; }
    let n = 0;
    const step = Math.max(1, Math.ceil(target / (dur / 25)));
    ref.current = setInterval(() => {
      n += step;
      if (n >= target) { setV(target); clearInterval(ref.current); } else setV(n);
    }, 25);
    return () => clearInterval(ref.current);
  }, [target, dur]);
  return v;
}

/* ── Colour map ──────────────────────────────────────────────────────── */
const STATUS_COLORS = {
  'Pending Founder Approval': '#8b5cf6',
  'Pending': '#8b5cf6',
  'Approved': '#22c55e',
  'Rejected': '#ef4444',
  'Returned': '#3b82f6',
  'MoreInfoRequested': '#f59e0b',
  'Meeting Confirmed by Both Parties': '#14b8a6',
  'Handover': '#06b6d4',
};
const fallbackColors = ['#8b5cf6','#22c55e','#f59e0b','#ef4444','#3b82f6','#14b8a6','#06b6d4','#ec4899'];

/* ── Custom chart tooltip ────────────────────────────────────────────── */
const ChartTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0];
  return (
    <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '8px 14px', boxShadow: '0 4px 16px rgba(0,0,0,0.08)' }}>
      <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: '#0f172a' }}>{d.payload.name}</p>
      <p style={{ margin: '2px 0 0', fontSize: 12, color: d.color }}>{d.value} claim{d.value !== 1 ? 's' : ''}</p>
    </div>
  );
};

/* ═════════════════════════════════════════════════════════════════════ */
export default function Dashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('alerts');
  const [myReports, setMyReports] = useState([]);
  const [myClaims, setMyClaims] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [chatClaim, setChatClaim] = useState(null);
  const [qrClaim, setQrClaim] = useState(null);
  const [scanClaim, setScanClaim] = useState(null);

  const [actionModal, setActionModal] = useState(null);
  const [meetingSpot, setMeetingSpot] = useState('Central Library Help Desk');
  const [meetingTime, setMeetingTime] = useState('Today at 4:30 PM');
  const [meetingNote, setMeetingNote] = useState('Please bring your college ID card for verification.');
  const [feedbackText, setFeedbackText] = useState('');
  const [actionSubmitting, setActionSubmitting] = useState(false);
  const [extraProofs, setExtraProofs] = useState({});

  /* ── Load ───────────────────────────────────────────────────────── */
  const loadAllData = async () => {
    try {
      const email = (user?.useremail || '').toLowerCase().trim();
      const [reportsRes, claimsRes, notifsRes] = await Promise.allSettled([
        ReportsAPI.getMine(), ClaimsAPI.getMyClaims(email), NotificationsAPI.getAll(email),
      ]);
      if (reportsRes.status === 'fulfilled' && Array.isArray(reportsRes.value.reports)) {
        setMyReports(reportsRes.value.reports);
      } else if (email) {
        const allRes = await ReportsAPI.getAll({ limit: 200 }).catch(() => null);
        if (allRes?.reports) setMyReports(allRes.reports.filter(r => (r.postedByEmail || '').toLowerCase().trim() === email));
      }
      if (claimsRes.status === 'fulfilled' && claimsRes.value.claims) setMyClaims(claimsRes.value.claims);
      if (notifsRes.status === 'fulfilled' && notifsRes.value.notifications) setAlerts(notifsRes.value.notifications);
    } catch (err) { console.warn('Dashboard:', err); }
    finally { setLoading(false); }
  };
  useEffect(() => { loadAllData(); }, [user]);

  /* ── Handlers ──────────────────────────────────────────────────── */
  const handleDeleteReport = async (id) => {
    if (!window.confirm('Delete this report?')) return;
    try { await ReportsAPI.delete(id); setMyReports(p => p.filter(r => (r.id || r._id) !== id)); }
    catch (err) { alert(err.message); }
  };

  const openFinderAction = (type, claim) => {
    setActionModal({ type, claim }); setFeedbackText('');
    if (type === 'approve') {
      setMeetingSpot(claim.meetingDetails?.location || 'Central Library Help Desk');
      setMeetingTime(claim.meetingDetails?.time || 'Today at 4:30 PM');
      setMeetingNote(claim.meetingDetails?.note || 'Please bring your college ID card for verification.');
    }
  };

  const handleFinderActionSubmit = async (e) => {
    e.preventDefault(); if (!actionModal) return;
    const { type, claim } = actionModal; setActionSubmitting(true);
    try {
      const itemLabel = claim.itemName || claim.itemTitle || 'your item';
      const claimantEmail = claim.claimantEmail || claim.claimedByEmail;
      if (type === 'approve') {
        await ClaimsAPI.updateStatus(claim.claimId, { status: 'Approved', meetingDetails: { location: meetingSpot.trim(), time: meetingTime.trim(), note: meetingNote.trim() } });
        if (claimantEmail) await NotificationsAPI.create({ recipientEmail: claimantEmail, senderEmail: user?.useremail || '', senderName: user?.username || 'Finder', type: 'Claim Approved', message: `Your claim for "${itemLabel}" was approved! Meeting: ${meetingSpot.trim()} (${meetingTime.trim()}).`, claimId: claim.claimId, reportId: claim.reportId }).catch(() => {});
      } else if (type === 'moreinfo') {
        await ClaimsAPI.updateStatus(claim.claimId, { status: 'MoreInfoRequested', founderFeedback: feedbackText.trim() });
        if (claimantEmail) await NotificationsAPI.create({ recipientEmail: claimantEmail, senderEmail: user?.useremail || '', senderName: user?.username || 'Finder', type: 'More Details Needed', message: `Finder requested more details for "${itemLabel}": "${feedbackText.trim()}"`, claimId: claim.claimId, reportId: claim.reportId }).catch(() => {});
      } else if (type === 'reject') {
        await ClaimsAPI.updateStatus(claim.claimId, { status: 'Rejected', rejectionReason: feedbackText.trim() || 'Ownership proof did not match item details.' });
        if (claimantEmail) await NotificationsAPI.create({ recipientEmail: claimantEmail, senderEmail: user?.useremail || '', senderName: user?.username || 'Finder', type: 'Claim Rejected', message: `Your claim for "${itemLabel}" was rejected: ${feedbackText.trim() || 'Proof did not match.'}`, claimId: claim.claimId, reportId: claim.reportId }).catch(() => {});
      }
      setActionModal(null); await loadAllData();
    } catch (err) { alert(err.message); } finally { setActionSubmitting(false); }
  };

  const handleMarkClaimReturned = async (claim) => {
    try {
      await ClaimsAPI.updateStatus(claim.claimId, { status: 'Returned' });
      const ce = claim.claimantEmail || claim.claimedByEmail;
      if (ce) await NotificationsAPI.create({ recipientEmail: ce, senderEmail: user?.useremail || '', senderName: user?.username || 'Finder', type: 'Item Returned', message: `Handover complete! "${claim.itemName || claim.itemTitle || 'Item'}" marked Returned.`, claimId: claim.claimId, reportId: claim.reportId }).catch(() => {});
      await loadAllData();
    } catch (err) { alert(err.message); }
  };

  const handleConfirmMeeting = async (claim) => {
    try {
      await ClaimsAPI.updateStatus(claim.claimId, { status: 'Meeting Confirmed by Both Parties' });
      const oe = claim.ownerEmail || claim.reporterEmail;
      if (oe) await NotificationsAPI.create({ recipientEmail: oe, senderEmail: user?.useremail || '', senderName: user?.username || 'Claimant', type: 'Meeting Confirmed', message: `${user?.username || 'Claimant'} confirmed the handover meeting for "${claim.itemName || claim.itemTitle}" at ${claim.meetingDetails?.location || 'the spot'}.`, claimId: claim.claimId, reportId: claim.reportId }).catch(() => {});
      await loadAllData();
    } catch (err) { alert(err.message); }
  };

  const handleSubmitExtraProof = async (claim) => {
    const extra = (extraProofs[claim.claimId] || '').trim(); if (!extra) return;
    try {
      await ClaimsAPI.updateStatus(claim.claimId, { status: 'Pending Founder Approval', proofDetails: `${claim.proofDetails || ''}\n[Additional Details]: ${extra}` });
      const oe = claim.ownerEmail || claim.reporterEmail;
      if (oe) await NotificationsAPI.create({ recipientEmail: oe, senderEmail: user?.useremail || '', senderName: user?.username || 'Claimant', type: 'Updated Proof', message: `${user?.username || 'Claimant'} added more proof for "${claim.itemName || claim.itemTitle}": "${extra}"`, claimId: claim.claimId, reportId: claim.reportId }).catch(() => {});
      setExtraProofs(p => ({ ...p, [claim.claimId]: '' })); await loadAllData();
    } catch (err) { alert(err.message); }
  };

  /* ── Derived ───────────────────────────────────────────────────── */
  const myEmail = (user?.useremail || '').toLowerCase().trim();
  const receivedClaims = myClaims.filter(c => (c.ownerEmail || c.reporterEmail || c.reportOwnerEmail || '').toLowerCase().trim() === myEmail);
  const sentClaims = myClaims.filter(c => (c.claimantEmail || c.claimedByEmail || '').toLowerCase().trim() === myEmail);

  const animReports  = useCountUp(myReports.length);
  const animAlerts   = useCountUp(alerts.length);
  const animSent     = useCountUp(sentClaims.length);
  const animMeetings = useCountUp(myClaims.filter(c => c.status === 'Approved' || c.status === 'Handover' || (c.status || '').includes('Confirmed')).length);

  const lostCount  = myReports.filter(r => r.type === 'lost').length;
  const foundCount = myReports.filter(r => r.type === 'found').length;

  /* ── Bar chart data ────────────────────────────────────────────── */
  const claimBarData = (() => {
    const counts = {};
    myClaims.forEach(c => { const s = c.status || 'Pending'; counts[s] = (counts[s] || 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({
      name: name.length > 18 ? name.slice(0, 16) + '…' : name,
      fullName: name, value,
      color: STATUS_COLORS[name] || fallbackColors[Object.keys(counts).indexOf(name) % fallbackColors.length],
    }));
  })();

  /* ── Status chip helper ────────────────────────────────────────── */
  const statusChip = (st) => {
    const map = {
      Rejected: { bg: '#fef2f2', fg: '#dc2626', bd: '#fecaca' },
      Returned: { bg: '#f0fdf4', fg: '#16a34a', bd: '#bbf7d0' },
      Approved: { bg: '#eff6ff', fg: '#2563eb', bd: '#bfdbfe' },
      MoreInfoRequested: { bg: '#fffbeb', fg: '#d97706', bd: '#fde68a' },
      Confirmed: { bg: '#f0fdfa', fg: '#0d9488', bd: '#99f6e4' },
    };
    const m = Object.keys(map).find(k => st.includes(k));
    const c = m ? map[m] : { bg: '#f5f3ff', fg: '#7c3aed', bd: '#ddd6fe' };
    return { background: c.bg, color: c.fg, border: `1px solid ${c.bd}`, padding: '3px 10px', borderRadius: 6, fontSize: 11, fontWeight: 700, letterSpacing: '0.02em' };
  };

  /* ── Tabs ───────────────────────────────────────────────────────── */
  const tabs = [
    { id: 'alerts',   icon: 'bi-bell-fill',              label: 'Alerts',           badge: alerts.length,         color: '#f59e0b' },
    { id: 'received', icon: 'bi-inbox-fill',              label: 'Claims Received',  badge: receivedClaims.length, color: '#22c55e' },
    { id: 'myclaims', icon: 'bi-send-check-fill',         label: 'My Claims',        badge: sentClaims.length,     color: '#3b82f6' },
    { id: 'reports',  icon: 'bi-file-earmark-text-fill',  label: 'My Reports',       badge: myReports.length,      color: '#8b5cf6' },
  ];

  if (loading) return (
    <div style={{ minHeight: '80vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
      <div className="spinner-border" style={{ color: '#059669', width: 44, height: 44 }} />
      <p style={{ marginTop: 16, color: '#94a3b8', fontWeight: 500 }}>Loading dashboard…</p>
    </div>
  );

  /* ═══════════════════════════════════════════════════════════════════
     RENDER
     ═══════════════════════════════════════════════════════════════════ */
  return (
    <div style={{ background: '#f8fafc', minHeight: '100vh', paddingBottom: 48 }}>

      {/* ─── Animations ────────────────────────────────────────────── */}
      <style>{`
        @keyframes fadeUp   { from{opacity:0;transform:translateY(18px)} to{opacity:1;transform:translateY(0)} }
        @keyframes fadeIn   { from{opacity:0} to{opacity:1} }
        @keyframes scaleIn  { from{opacity:0;transform:scale(.92)} to{opacity:1;transform:scale(1)} }
        @keyframes slideR   { from{opacity:0;transform:translateX(-14px)} to{opacity:1;transform:translateX(0)} }
        @keyframes pulse    { 0%,100%{opacity:1} 50%{opacity:.4} }
        @keyframes shimmer  { 0%{background-position:-200% 0} 100%{background-position:200% 0} }
        @keyframes popIn    { 0%{opacity:0;transform:scale(.8)} 60%{transform:scale(1.04)} 100%{opacity:1;transform:scale(1)} }
        .dash-hover:hover   { transform:translateY(-3px)!important; box-shadow:0 8px 28px rgba(0,0,0,.1)!important }
        .dash-btn:hover     { filter:brightness(1.08); transform:translateY(-1px) }
        .dash-btn:active    { transform:scale(.97) }
        .dash-tab:hover     { background:rgba(255,255,255,.7)!important }
      `}</style>

      {/* ─── Hero Header ───────────────────────────────────────────── */}
      <header style={{
        background: 'linear-gradient(135deg,#041512 0%,#064e3b 60%,#065f46 100%)',
        padding: '32px 0 0', position: 'relative', overflow: 'hidden',
      }}>
        {/* decorative circles */}
        <div style={{ position: 'absolute', top: -80, right: -60, width: 220, height: 220, borderRadius: '50%', background: 'rgba(16,185,129,0.08)' }} />
        <div style={{ position: 'absolute', bottom: -50, left: -30, width: 160, height: 160, borderRadius: '50%', background: 'rgba(52,211,153,0.06)' }} />

        <div className="container" style={{ position: 'relative', zIndex: 1 }}>
          {/* Top row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', animation: 'fadeUp .5s ease both' }}>
            <div style={{
              width: 50, height: 50, borderRadius: 14,
              background: 'linear-gradient(135deg,#10b981,#059669)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#fff', fontSize: 22, flexShrink: 0,
              boxShadow: '0 4px 16px rgba(16,185,129,0.4)',
            }}>
              <i className="bi bi-person-fill" />
            </div>
            <div style={{ flex: 1, minWidth: 180 }}>
              <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#fff', fontFamily: "'Sora',sans-serif" }}>
                Welcome, <span style={{ color: '#6ee7b7' }}>{user?.username || 'Student'}</span>
              </h1>
              <p style={{ margin: '2px 0 0', fontSize: 13, color: 'rgba(255,255,255,0.4)' }}>
                {user?.useremail}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 12px',
                borderRadius: 50, background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.25)',
                color: '#6ee7b7', fontSize: 11, fontWeight: 600,
              }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#34d399', animation: 'pulse 2s infinite' }} />
                Active
              </span>
              <Link to="/report" className="dash-btn" style={{
                display: 'inline-flex', alignItems: 'center', gap: 5, padding: '9px 18px',
                borderRadius: 10, background: '#10b981', color: '#fff', fontSize: 13, fontWeight: 700,
                textDecoration: 'none', boxShadow: '0 2px 12px rgba(16,185,129,0.35)',
                border: 'none', transition: 'all .15s',
              }}>
                <i className="bi bi-plus-lg" />New Report
              </Link>
            </div>
          </div>

          {/* ─── Stat Cards ────────────────────────────────────────── */}
          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12,
            marginTop: 24, paddingTop: 20, borderTop: '1px solid rgba(255,255,255,0.08)',
          }}>
            {[
              { label: 'Reports', value: animReports, icon: 'bi-file-earmark-text', accent: '#059669', sub: `${lostCount} lost · ${foundCount} found` },
              { label: 'Alerts',  value: animAlerts,  icon: 'bi-bell',              accent: '#f59e0b', sub: `${alerts.filter(a => !a.isRead).length} unread` },
              { label: 'Claims Sent', value: animSent, icon: 'bi-send-check',       accent: '#3b82f6', sub: `${sentClaims.filter(c => c.status === 'Approved').length} approved` },
              { label: 'Meetings',    value: animMeetings, icon: 'bi-calendar-check', accent: '#8b5cf6', sub: `${myReports.filter(r => r.status === 'Returned').length} returned` },
            ].map((s, i) => (
              <div key={i} className="dash-hover" style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '16px 18px', borderRadius: 14,
                background: 'rgba(255,255,255,0.06)', backdropFilter: 'blur(8px)',
                border: '1px solid rgba(255,255,255,0.08)',
                animation: `fadeUp .5s ease ${.1 + i * .08}s both`,
                transition: 'transform .2s, box-shadow .2s', cursor: 'default',
              }}>
                <div style={{
                  width: 40, height: 40, borderRadius: 10, display: 'flex',
                  alignItems: 'center', justifyContent: 'center', fontSize: 17, flexShrink: 0,
                  background: `${s.accent}18`, color: s.accent,
                }}>
                  <i className={`bi ${s.icon}`} />
                </div>
                <div>
                  <span style={{ display: 'block', fontSize: 24, fontWeight: 800, color: '#fff', lineHeight: 1, fontFamily: "'Sora',sans-serif" }}>{s.value}</span>
                  <span style={{ display: 'block', fontSize: 11, color: 'rgba(255,255,255,0.55)', fontWeight: 600, marginTop: 2 }}>{s.label}</span>
                  <span style={{ display: 'block', fontSize: 10, color: 'rgba(255,255,255,0.28)', marginTop: 1 }}>{s.sub}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </header>

      <div className="container" style={{ marginTop: 20 }}>

        {/* ─── Claim Status Bar Chart ──────────────────────────────── */}
        <div className="dash-hover" style={{
          background: '#fff', borderRadius: 16, padding: '20px 24px', marginBottom: 18,
          border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          animation: 'fadeUp .5s ease .3s both', transition: 'transform .2s, box-shadow .2s',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 34, height: 34, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: 'linear-gradient(135deg,#3b82f6,#6366f1)', color: '#fff', fontSize: 15,
              }}>
                <i className="bi bi-bar-chart-fill" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#0f172a', fontFamily: "'Sora',sans-serif" }}>
                  Claim Status Overview
                </h3>
                <p style={{ margin: 0, fontSize: 11, color: '#94a3b8' }}>Distribution of your claim statuses</p>
              </div>
            </div>
            <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 500 }}>
              {myClaims.length} total claim{myClaims.length !== 1 ? 's' : ''}
            </span>
          </div>

          {claimBarData.length > 0 ? (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={claimBarData} barSize={32} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b', fontWeight: 500 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(0,0,0,0.03)', radius: 6 }} />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} animationDuration={1400} animationEasing="ease-out">
                  {claimBarData.map((d, i) => <Cell key={i} fill={d.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: 140, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>
              <div style={{ textAlign: 'center' }}>
                <i className="bi bi-bar-chart" style={{ fontSize: 36, opacity: 0.2, display: 'block', marginBottom: 6 }} />
