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
                <span style={{ fontSize: 13 }}>No claims yet — data will appear here</span>
              </div>
            </div>
          )}

          {/* Legend chips */}
          {claimBarData.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              {claimBarData.map((d, i) => (
                <span key={i} style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, color: '#475569',
                  padding: '3px 10px', borderRadius: 6, background: '#f8fafc', border: '1px solid #f1f5f9',
                  animation: `popIn .3s ease ${.5 + i * .06}s both`,
                }}>
                  <span style={{ width: 8, height: 8, borderRadius: 3, background: d.color, flexShrink: 0 }} />
                  {d.fullName}: <strong>{d.value}</strong>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* ─── Tab Bar ─────────────────────────────────────────────── */}
        <nav style={{
          display: 'flex', gap: 4, padding: 4, borderRadius: 14,
          background: '#f1f5f9', border: '1px solid #e2e8f0', overflowX: 'auto', marginBottom: 16,
          animation: 'fadeUp .5s ease .4s both',
        }}>
          {tabs.map(t => {
            const active = activeTab === t.id;
            return (
              <button key={t.id} onClick={() => setActiveTab(t.id)}
                className={active ? '' : 'dash-tab'}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 7, padding: '10px 16px',
                  borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600,
                  fontFamily: "'Sora',sans-serif", whiteSpace: 'nowrap', transition: 'all .2s',
                  background: active ? '#fff' : 'transparent',
                  color: active ? '#0f172a' : '#64748b',
                  boxShadow: active ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                }}>
                <i className={`bi ${t.icon}`} style={{ color: active ? t.color : '#94a3b8', fontSize: 15 }} />
                <span>{t.label}</span>
                <span style={{
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  minWidth: 20, height: 20, borderRadius: 6, fontSize: 11, fontWeight: 700, padding: '0 6px',
                  background: active ? t.color : '#e2e8f0', color: active ? '#fff' : '#64748b',
                  transition: 'all .2s',
                }}>{t.badge}</span>
              </button>
            );
          })}
        </nav>

        {/* ═══════ TAB PANELS ═══════════════════════════════════════ */}
        <div style={{
          background: '#fff', borderRadius: 18, padding: '24px 28px',
          border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          animation: 'scaleIn .3s ease both',
        }}>

          {/* ─── Alerts ────────────────────────────────────────────── */}
          {activeTab === 'alerts' && (<>
            <SectionHead icon="bi-bell-fill" color="#f59e0b" title="Found Item Alerts" sub="Notifications about items matching your lost reports" />
            {alerts.length === 0 ? <Empty icon="bi-bell-slash" text="No alerts yet — matches will appear here" /> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {alerts.map((al, i) => (
                  <div key={al._id || i} className="dash-hover" style={{
                    display: 'flex', alignItems: 'center', gap: 12, padding: '14px 18px',
                    borderRadius: 12, background: '#fafafa', border: '1px solid #f1f5f9',
                    transition: 'all .2s', animation: `slideR .4s ease ${i * .05}s both`,
                    cursor: 'default',
                  }}>
                    <div style={{ width: 36, height: 36, borderRadius: 10, background: '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <i className="bi bi-bell-fill" style={{ color: '#f59e0b', fontSize: 15 }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ padding: '2px 8px', borderRadius: 5, background: '#fef3c7', color: '#92400e', fontSize: 10, fontWeight: 700, marginRight: 8 }}>{al.type || 'Alert'}</span>
                      <span style={{ fontSize: 13, color: '#334155', fontWeight: 500 }}>{al.message || al.text}</span>
                    </div>
                    <Link to="/matches" className="dash-btn" style={{
                      padding: '7px 14px', borderRadius: 8, background: '#059669', color: '#fff',
                      fontSize: 12, fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap',
                      transition: 'all .15s', flexShrink: 0,
                    }}>
                      View Matches →
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </>)}

          {/* ─── Claims Received ───────────────────────────────────── */}
          {activeTab === 'received' && (<>
            <SectionHead icon="bi-inbox-fill" color="#22c55e" title="Claims Received" sub="Review proof, approve or reject, and schedule handovers" />
            {receivedClaims.length === 0 ? <Empty icon="bi-inbox" text="No claim requests received yet" /> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {receivedClaims.map((claim, ci) => {
                  const st = claim.status || 'Pending Founder Approval';
                  const closed = st === 'Rejected' || st === 'Returned';
                  return (
                    <div key={claim.claimId || claim._id} className="dash-hover" style={{
                      padding: 20, borderRadius: 14, border: '1px solid #e2e8f0', background: '#fafafa',
                      transition: 'all .2s', animation: `fadeUp .4s ease ${ci * .06}s both`,
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12, gap: 10, flexWrap: 'wrap' }}>
                        <div>
                          <h3 style={{ margin: 0, fontWeight: 700, color: '#0f172a', fontSize: 16 }}>{claim.itemName || claim.itemTitle || 'Item Claim'}</h3>
                          <p style={{ margin: '3px 0 0', fontSize: 12, color: '#64748b' }}>
                            <i className="bi bi-person-fill" style={{ marginRight: 4 }} />{claim.claimantName} · <span style={{ opacity: .7 }}>{claim.claimantEmail}</span>
                          </p>
                        </div>
                        <span style={statusChip(st)}>{st}</span>
                      </div>

                      <div style={{ padding: '12px 16px', borderRadius: 10, background: '#fff', border: '1px solid #e2e8f0', marginBottom: 10 }}>
                        <span style={{ display: 'block', fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 4 }}>Submitted Proof</span>
                        <p style={{ margin: 0, fontSize: 13, color: '#334155', lineHeight: 1.5, whiteSpace: 'pre-line' }}>{claim.proofDetails}</p>
                      </div>

                      {claim.founderFeedback && <InfoBox bg="#fffbeb" bd="#fde68a" icon="bi-chat-left-quote-fill" iconColor="#d97706"><strong style={{ color: '#92400e' }}>Your Detail Request:</strong> <span style={{ color: '#78350f' }}>{claim.founderFeedback}</span></InfoBox>}
                      {claim.meetingDetails?.location && <InfoBox bg="#f0fdf4" bd="#bbf7d0" icon="bi-geo-alt-fill" iconColor="#16a34a"><strong style={{ color: '#166534' }}>Meeting:</strong> <span style={{ color: '#14532d' }}>{claim.meetingDetails.location} · {claim.meetingDetails.time}</span></InfoBox>}
                      {claim.rejectionReason && <InfoBox bg="#fef2f2" bd="#fecaca" icon="bi-x-octagon-fill" iconColor="#dc2626"><strong style={{ color: '#991b1b' }}>Rejection:</strong> <span style={{ color: '#7f1d1d' }}>{claim.rejectionReason}</span></InfoBox>}

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                        {!closed && (<>
                          <Btn bg="#059669" color="#fff" onClick={() => openFinderAction('approve', claim)}><i className="bi bi-check-circle me-1" />Approve & Meet</Btn>
                          <Btn bg="#fff" color="#3b82f6" border="#bfdbfe" onClick={() => openFinderAction('moreinfo', claim)}><i className="bi bi-question-circle me-1" />More Details</Btn>
                          <Btn bg="#fff" color="#dc2626" border="#fecaca" onClick={() => openFinderAction('reject', claim)}><i className="bi bi-x-circle me-1" />Reject</Btn>
                        </>)}
                        {(st.includes('Approved') || st.includes('Confirmed')) && (
                          <Btn bg="#0f172a" color="#fff" onClick={() => handleMarkClaimReturned(claim)}><i className="bi bi-box-arrow-in-down-left me-1" />Mark Returned</Btn>
                        )}
                        <Btn bg="#fff" color="#475569" border="#e2e8f0" onClick={() => setChatClaim(claim)}><i className="bi bi-chat-dots me-1" />Chat</Btn>
                        <Btn bg="#059669" color="#fff" onClick={() => setScanClaim(claim)}><i className="bi bi-qr-code-scan me-1" />QR Scan</Btn>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>)}

          {/* ─── My Claims ─────────────────────────────────────────── */}
          {activeTab === 'myclaims' && (<>
            <SectionHead icon="bi-send-check-fill" color="#3b82f6" title="My Submitted Claims" sub="Track the status of ownership proofs you submitted" />
            {sentClaims.length === 0 ? <Empty icon="bi-send-x" text="No claims submitted yet — head to Match Engine" /> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {sentClaims.map((claim, ci) => {
                  const st = claim.status || 'Submitted';
                  return (
                    <div key={claim.id || claim._id} className="dash-hover" style={{
                      padding: 20, borderRadius: 14, border: '1px solid #e2e8f0', background: '#fafafa',
                      transition: 'all .2s', animation: `fadeUp .4s ease ${ci * .06}s both`,
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12, gap: 10, flexWrap: 'wrap' }}>
                        <div>
                          <h3 style={{ margin: 0, fontWeight: 700, color: '#0f172a', fontSize: 16 }}>{claim.itemName || claim.itemTitle || 'Item Claim'}</h3>
                          {claim.verificationPin && <p style={{ margin: '3px 0 0', fontSize: 12, color: '#94a3b8' }}>PIN: <strong style={{ color: '#475569' }}>{claim.verificationPin}</strong></p>}
                        </div>
                        <span style={statusChip(st)}>{st.toUpperCase()}</span>
                      </div>

                      <div style={{ padding: '12px 16px', borderRadius: 10, background: '#fff', border: '1px solid #e2e8f0', marginBottom: 10 }}>
                        <span style={{ display: 'block', fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 4 }}>My Proof</span>
                        <p style={{ margin: 0, fontSize: 13, color: '#334155', lineHeight: 1.5, whiteSpace: 'pre-line' }}>{claim.proofDetails}</p>
                      </div>

                      {claim.meetingDetails?.location && (
                        <InfoBox bg="#f0fdf4" bd="#bbf7d0" icon="bi-geo-alt-fill" iconColor="#16a34a">
                          <strong style={{ color: '#166534' }}>Meeting:</strong> <span style={{ color: '#14532d' }}>{claim.meetingDetails.location} · {claim.meetingDetails.time}</span>
                          {claim.meetingDetails.note && <div style={{ marginTop: 4, fontSize: 11, color: '#166534', opacity: .8 }}>{claim.meetingDetails.note}</div>}
                        </InfoBox>
                      )}

                      {st === 'MoreInfoRequested' && (
                        <div style={{ padding: 14, borderRadius: 10, background: '#fffbeb', border: '1px solid #fde68a', marginBottom: 10 }}>
                          <div style={{ fontSize: 12, color: '#92400e', marginBottom: 10 }}>
                            <strong>Finder requested more details:</strong> {claim.founderFeedback}
                          </div>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <input type="text" placeholder="Enter additional proof…"
                              value={extraProofs[claim.claimId] || ''}
                              onChange={e => setExtraProofs(p => ({ ...p, [claim.claimId]: e.target.value }))}
                              style={{ flex: 1, padding: '8px 12px', borderRadius: 8, border: '1px solid #fde68a', fontSize: 13, outline: 'none', transition: 'border .15s' }} />
                            <Btn bg="#d97706" color="#fff" onClick={() => handleSubmitExtraProof(claim)}>Send</Btn>
                          </div>
                        </div>
                      )}

                      {st === 'Rejected' && claim.rejectionReason && (
                        <InfoBox bg="#fef2f2" bd="#fecaca" icon="bi-x-octagon-fill" iconColor="#dc2626">
                          <strong style={{ color: '#991b1b' }}>Rejection:</strong> <span style={{ color: '#7f1d1d' }}>{claim.rejectionReason}</span>
                        </InfoBox>
                      )}

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                        {st === 'Approved' && <Btn bg="#059669" color="#fff" onClick={() => handleConfirmMeeting(claim)}><i className="bi bi-check2-all me-1" />Confirm Meeting</Btn>}
                        <Btn bg="#fff" color="#475569" border="#e2e8f0" onClick={() => setChatClaim(claim)}><i className="bi bi-chat-dots me-1" />Chat</Btn>
                        <Btn bg="#059669" color="#fff" onClick={() => setQrClaim(claim)}>QR Pass <i className="bi bi-qr-code ms-1" /></Btn>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>)}

          {/* ─── My Reports ────────────────────────────────────────── */}
          {activeTab === 'reports' && (<>
            <SectionHead icon="bi-file-earmark-text-fill" color="#8b5cf6" title="My Reports"
              sub="Items you have reported lost or found on campus"
              right={<Link to="/report" className="dash-btn" style={{ padding: '7px 16px', borderRadius: 10, background: '#059669', color: '#fff', fontSize: 13, fontWeight: 600, textDecoration: 'none', transition: 'all .15s' }}>+ New Report</Link>} />
            {myReports.length === 0 ? <Empty icon="bi-journal-plus" text="No reports posted yet" /> : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
                {myReports.map((report, ri) => (
                  <div key={report.id || report._id} className="dash-hover" style={{
                    padding: 18, borderRadius: 14, border: '1px solid #e2e8f0', background: '#fafafa',
                    display: 'flex', flexDirection: 'column', transition: 'all .2s',
                    animation: `fadeUp .4s ease ${ri * .05}s both`,
                  }}>
                    <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <span style={{
                        padding: '2px 8px', borderRadius: 5, fontSize: 10, fontWeight: 800, letterSpacing: '.04em',
                        color: '#fff', background: report.type === 'lost' ? '#ef4444' : '#22c55e',
                      }}>{(report.type || '').toUpperCase()}</span>
                      <span style={{ padding: '2px 8px', borderRadius: 5, fontSize: 10, fontWeight: 600, background: '#f1f5f9', color: '#475569' }}>{report.status || 'Searching'}</span>
                      <span style={{ marginLeft: 'auto', fontSize: 11, color: '#94a3b8' }}>{report.zone}</span>
                    </div>
                    <h4 style={{ margin: '0 0 4px', fontWeight: 700, color: '#0f172a', fontSize: 15 }}>{report.itemName}</h4>
                    <p style={{ margin: '0 0 12px', fontSize: 13, color: '#64748b', lineHeight: 1.5, flex: 1 }}>{report.description}</p>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid #f1f5f9' }}>
                      <Link to={`/matches?id=${report.id || report._id}`} className="dash-btn" style={{ padding: '6px 14px', borderRadius: 8, background: '#f8fafc', color: '#475569', fontSize: 12, fontWeight: 600, textDecoration: 'none', border: '1px solid #e2e8f0', transition: 'all .15s' }}>Check Matches</Link>
                      <button onClick={() => handleDeleteReport(report.id || report._id)} className="dash-btn"
                        style={{ width: 30, height: 30, borderRadius: 8, border: 'none', background: '#fef2f2', color: '#ef4444', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, transition: 'all .15s' }}>
                        <i className="bi bi-trash3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>)}
        </div>
      </div>

      {/* ═══════ MODALS ════════════════════════════════════════════ */}
      {chatClaim && <ChatModal claim={chatClaim} onClose={() => setChatClaim(null)} onRefresh={loadAllData} />}
      {qrClaim && <QRPassModal claim={qrClaim} onClose={() => setQrClaim(null)} />}
      {scanClaim && <QRScanModal claim={scanClaim} onClose={() => setScanClaim(null)} onVerifySuccess={handleMarkClaimReturned} />}

      {actionModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1050, padding: 20 }}>
          <div style={{ background: '#fff', borderRadius: 20, width: '100%', maxWidth: 500, overflow: 'hidden', boxShadow: '0 20px 60px rgba(0,0,0,.2)', animation: 'scaleIn .25s ease' }}>
            <div style={{ background: 'linear-gradient(135deg,#041512,#064e3b)', padding: '18px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#fff' }}>
                  {actionModal.type === 'approve' ? 'Approve & Set Meeting Spot' : actionModal.type === 'moreinfo' ? 'Request More Details' : 'Reject Claim'}
                </h2>
                <p style={{ margin: '4px 0 0', fontSize: 12, color: 'rgba(255,255,255,.5)' }}>
                  {actionModal.claim.itemName || actionModal.claim.itemTitle} · {actionModal.claim.claimantName}
                </p>
              </div>
              <button onClick={() => setActionModal(null)} style={{ background: 'rgba(255,255,255,.1)', border: 'none', color: '#fff', width: 30, height: 30, borderRadius: 8, cursor: 'pointer', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
            </div>
            <form onSubmit={handleFinderActionSubmit}>
              <div style={{ padding: 24 }}>
                {actionModal.type === 'approve' ? (<>
                  <label style={S.formLabel}>Campus Meeting Spot *</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                    {['Central Library Help Desk','Main Security Gate 1','Cafeteria Entrance','Student Activity Center','Admin Block Reception'].map(s => (
                      <button key={s} type="button" onClick={() => setMeetingSpot(s)} className="dash-btn"
                        style={{ padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all .15s',
                          border: meetingSpot === s ? '2px solid #059669' : '1px solid #e2e8f0',
                          background: meetingSpot === s ? '#ecfdf5' : '#fff', color: meetingSpot === s ? '#065f46' : '#64748b' }}>
                        {s}
                      </button>
                    ))}
                  </div>
                  <input type="text" value={meetingSpot} onChange={e => setMeetingSpot(e.target.value)} placeholder="Or custom spot…" style={S.formInput} required />
                  <label style={S.formLabel}>Time *</label>
                  <input type="text" value={meetingTime} onChange={e => setMeetingTime(e.target.value)} placeholder="e.g. Today at 4:30 PM" style={S.formInput} required />
                  <label style={S.formLabel}>Instructions</label>
                  <input type="text" value={meetingNote} onChange={e => setMeetingNote(e.target.value)} placeholder="e.g. Bring student ID" style={S.formInput} />
                </>) : actionModal.type === 'moreinfo' ? (<>
                  <label style={S.formLabel}>What extra detail should the claimant provide? *</label>
                  <textarea rows={3} value={feedbackText} onChange={e => setFeedbackText(e.target.value)} placeholder="e.g. Describe what's inside the pocket…" style={{ ...S.formInput, resize: 'vertical' }} required />
                </>) : (<>
                  <label style={S.formLabel}>Rejection Reason</label>
                  <textarea rows={3} value={feedbackText} onChange={e => setFeedbackText(e.target.value)} placeholder="e.g. Proof doesn't match…" style={{ ...S.formInput, resize: 'vertical' }} />
                </>)}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, padding: '0 24px 24px' }}>
                <Btn bg="#f1f5f9" color="#64748b" onClick={() => setActionModal(null)} type="button">Cancel</Btn>
                <button type="submit" disabled={actionSubmitting} className="dash-btn" style={{
                  padding: '9px 20px', borderRadius: 8, border: 'none', fontSize: 13, fontWeight: 700, cursor: 'pointer', color: '#fff',
                  opacity: actionSubmitting ? .6 : 1, transition: 'all .15s',
                  background: actionModal.type === 'reject' ? '#dc2626' : actionModal.type === 'moreinfo' ? '#3b82f6' : '#059669',
                }}>
                  {actionSubmitting ? 'Saving…' : actionModal.type === 'approve' ? 'Approve & Send' : actionModal.type === 'moreinfo' ? 'Send Request' : 'Confirm Reject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═════════════════════════════════════════════════════════════════════
   Shared tiny components
   ═════════════════════════════════════════════════════════════════════ */
function SectionHead({ icon, color, title, sub, right }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, paddingBottom: 14, borderBottom: '1px solid #f1f5f9' }}>
      <div>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#0f172a', fontFamily: "'Sora',sans-serif", display: 'flex', alignItems: 'center', gap: 8 }}>
          <i className={`bi ${icon}`} style={{ color, fontSize: 18 }} />{title}
        </h2>
        <p style={{ margin: '3px 0 0', fontSize: 12, color: '#94a3b8' }}>{sub}</p>
      </div>
      {right}
    </div>
  );
}

function Empty({ icon, text }) {
  return (
    <div style={{ textAlign: 'center', padding: '56px 20px', color: '#94a3b8', animation: 'fadeIn .5s ease' }}>
      <i className={`bi ${icon}`} style={{ fontSize: 44, opacity: .2, display: 'block', marginBottom: 10 }} />
      <p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>{text}</p>
    </div>
  );
}

function InfoBox({ bg, bd, icon, iconColor, children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '10px 14px', borderRadius: 10, background: bg, border: `1px solid ${bd}`, marginBottom: 10, fontSize: 12, lineHeight: 1.5 }}>
      <i className={`bi ${icon}`} style={{ color: iconColor, marginTop: 1, flexShrink: 0 }} />
      <div>{children}</div>
    </div>
  );
}

function Btn({ bg, color, border, onClick, type, children }) {
  return (
    <button type={type || 'button'} onClick={onClick} className="dash-btn"
      style={{
        padding: '8px 14px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer',
        display: 'inline-flex', alignItems: 'center', transition: 'all .15s',
        background: bg, color, border: border ? `1px solid ${border}` : 'none',
      }}>{children}</button>
  );
}

/* ═════════════════════════════════════════════════════════════════════ */
const S = {
  formLabel: { display: 'block', fontSize: 13, fontWeight: 700, color: '#0f172a', marginBottom: 6, marginTop: 14 },
  formInput: { width: '100%', padding: '10px 14px', borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', marginBottom: 4, transition: 'border .15s' },
};
