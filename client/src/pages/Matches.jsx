import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ReportsAPI, ClaimsAPI, NotificationsAPI } from '../services/api';
import { findMatches } from '../services/matching';

function ItemPhoto({ item, height = 200, width = '100%', radius = 14, onPreview, badge }) {
  const hasImg = Boolean(item?.image && item.image.trim());
  const isLost = item?.type === 'lost';

  return (
    <div
      onClick={() => hasImg && onPreview && onPreview({ item, src: item.image, title: item.itemName })}
      style={{
        width,
        height,
        borderRadius: radius,
        overflow: 'hidden',
        position: 'relative',
        flexShrink: 0,
        cursor: hasImg && onPreview ? 'pointer' : 'default',
        background: hasImg
          ? '#0f172a'
          : 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)',
        border: '1px solid rgba(15, 23, 42, 0.08)',
      }}
    >
      {hasImg ? (
        <>
          <img
            src={item.image}
            alt={item.itemName || 'Item'}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
              transition: 'transform 0.3s ease',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.05)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
          />
          {onPreview && (
            <span
              style={{
                position: 'absolute',
                bottom: 8,
                right: 8,
                padding: '4px 8px',
                borderRadius: 8,
                background: 'rgba(15, 23, 42, 0.72)',
                backdropFilter: 'blur(4px)',
                color: '#fff',
                fontSize: 11,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <i className="bi bi-arrows-fullscreen" /> Zoom
            </span>
          )}
        </>
      ) : (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#94a3b8',
          }}
        >
          <i className="bi bi-camera" style={{ fontSize: Math.min(36, height * 0.28), opacity: 0.5 }} />
          <span style={{ fontSize: 11, fontWeight: 600, marginTop: 4 }}>No photo uploaded</span>
        </div>
      )}

      {badge && (
        <span
          style={{
            position: 'absolute',
            top: 10,
            left: 10,
            padding: '4px 10px',
            borderRadius: 99,
            fontSize: 10,
            fontWeight: 800,
            letterSpacing: '0.05em',
            color: '#fff',
            background: isLost ? '#ef4444' : '#10b981',
            boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
          }}
        >
          {item?.type?.toUpperCase()}
        </span>
      )}
    </div>
  );
}

export default function Matches() {
  const { user } = useAuth();
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  const initialTargetId = queryParams.get('id');

  const [reports, setReports] = useState([]);
  const [targetId, setTargetId] = useState(initialTargetId || '');
  const [searchTerm, setSearchTerm] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [confidenceFilter, setConfidenceFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [expandedCard, setExpandedCard] = useState(null);

  // Image lightbox state
  const [previewImg, setPreviewImg] = useState(null);

  // Claim modal state
  const [claimTarget, setClaimTarget] = useState(null);
  const [claimProof, setClaimProof] = useState('');
  const [claimSubmitting, setClaimSubmitting] = useState(false);
  const [claimFeedback, setClaimFeedback] = useState(null);

  // Notify owner state
  const [notifyingId, setNotifyingId] = useState(null);
  const [notifiedIds, setNotifiedIds] = useState({});
  const [notifyToast, setNotifyToast] = useState(null);

  useEffect(() => {
    async function loadReports() {
      try {
        const res = await ReportsAPI.getAll({ limit: 200 });
        if (res.success && Array.isArray(res.reports) && res.reports.length > 0) {
          const activeReports = res.reports.filter(
            (r) => !['returned', 'closed'].includes((r.status || '').toLowerCase())
          );
          const listToUse = activeReports.length > 0 ? activeReports : res.reports;
          setReports(listToUse);

          if (!initialTargetId) {
            const myEmail = (user?.useremail || '').toLowerCase().trim();
            const myReport = myEmail
              ? listToUse.find((r) => (r.postedByEmail || '').toLowerCase().trim() === myEmail)
              : null;
            const defaultReport = myReport || listToUse[0];
            if (defaultReport) {
              setTargetId(defaultReport.id || defaultReport._id);
            }
          }
        }
      } catch (err) {
        console.error('Error fetching reports:', err);
      } finally {
        setLoading(false);
      }
    }
    loadReports();
  }, [user?.useremail, initialTargetId]);

  const targetItem = reports.find((r) => (r.id || r._id) === targetId) || reports[0];
  const allMatches = targetItem ? findMatches(targetItem, reports) : [];

  const filteredMatches = allMatches.filter((m) => {
    const q = searchTerm.toLowerCase().trim();
    const candidate = m.candidate;
    const matchQ =
      !q ||
      candidate.itemName?.toLowerCase().includes(q) ||
      candidate.description?.toLowerCase().includes(q) ||
      candidate.zone?.toLowerCase().includes(q);
    const matchCat = catFilter === 'all' || candidate.category === catFilter;
    const matchConf =
      confidenceFilter === 'all'
        ? true
        : confidenceFilter === 'high'
        ? m.score >= 70
        : m.score >= 45;
    return matchQ && matchCat && matchConf;
  });

  const highMatchesCount = allMatches.filter((m) => m.score >= 70).length;
  const topScore = allMatches.length > 0 ? allMatches[0].score : 0;

  const handleClaimSubmit = async (e) => {
    e.preventDefault();
    if (!claimTarget || !claimProof.trim()) return;

    setClaimSubmitting(true);
    setClaimFeedback(null);

    try {
      const res = await ClaimsAPI.create({
        reportId: claimTarget.id || claimTarget._id,
        itemName: claimTarget.itemName,
        reportType: claimTarget.type || 'found',
        ownerEmail: claimTarget.postedByEmail || '',
        ownerName: claimTarget.postedBy || 'Founder',
        claimantEmail: user?.useremail || 'student@campus.edu',
        claimantName: user?.username || 'Campus Student',
        claimantPhone: user?.contactPhone || '',
        proofDetails: claimProof,
      });

      if (res.success) {
        setClaimFeedback({ type: 'success', message: '✓ Claim submitted! You can now track it in your Dashboard.' });
        setTimeout(() => {
          setClaimTarget(null);
          setClaimProof('');
          setClaimFeedback(null);
        }, 1500);
      } else {
        setClaimFeedback({ type: 'danger', message: res.message || 'Failed to submit claim.' });
      }
    } catch (err) {
      setClaimFeedback({ type: 'danger', message: err.message || 'Error communicating with server.' });
    } finally {
      setClaimSubmitting(false);
    }
  };

  const handleNotifyOwner = async (candidate) => {
    const cId = candidate.id || candidate._id;
    if (!candidate.postedByEmail) {
      setNotifyToast({ type: 'danger', text: 'Owner email is not available for this report.' });
      return;
    }
    setNotifyingId(cId);
    setNotifyToast(null);
    try {
      const senderName = user?.username || 'A Campus Finder';
      const zoneText = targetItem?.zone || candidate.zone || 'campus';
      await NotificationsAPI.create({
        recipientEmail: candidate.postedByEmail,
        senderEmail: user?.useremail || '',
        senderName,
        type: 'Found Match Alert',
        message: `${senderName} reported finding a match for your lost "${candidate.itemName}" near ${zoneText}.`,
        reportId: cId,
      });
      setNotifiedIds((prev) => ({ ...prev, [cId]: true }));
      setNotifyToast({ type: 'success', text: `Notification sent to ${candidate.postedBy || candidate.postedByEmail}!` });
    } catch (err) {
      setNotifyToast({ type: 'danger', text: err.message || 'Failed to notify owner.' });
    } finally {
      setNotifyingId(null);
    }
  };

  return (
    <div style={{ background: 'linear-gradient(160deg, #d1fae5 0%, #ecfdf5 45%, #a7f3d0 100%)', minHeight: '100vh', paddingBottom: 56 }}>
      <style>{`
        @keyframes mFadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes mPulseGlow { 0%, 100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.45); } 50% { box-shadow: 0 0 0 8px rgba(16, 185, 129, 0); } }
        @keyframes mShimmer { 0% { transform: translateX(-120%) skewX(-18deg); } 100% { transform: translateX(220%) skewX(-18deg); } }
        .m-target-hero {
          background: linear-gradient(135deg, #031510 0%, #064e3b 55%, #047857 100%);
          border: 1.5px solid rgba(52, 211, 153, 0.55);
          box-shadow: 0 18px 42px rgba(4, 21, 18, 0.25), 0 0 28px rgba(16, 185, 129, 0.18);
          position: relative;
          overflow: hidden;
          transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.3s ease, border-color 0.3s ease;
        }
        .m-target-hero:hover {
          transform: translateY(-4px);
          border-color: #34d399;
          box-shadow: 0 24px 52px rgba(4, 21, 18, 0.32), 0 0 36px rgba(52, 211, 153, 0.28);
        }
        .m-card {
          background: linear-gradient(165deg, #ffffff 0%, #ecfdf5 65%, #d1fae5 100%) !important;
          border: 1.5px solid #6ee7b7 !important;
          box-shadow: 0 8px 24px rgba(5, 150, 105, 0.1) !important;
          position: relative;
          overflow: hidden;
          transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.28s ease, border-color 0.28s ease;
        }
        .m-card::after {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          width: 45%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent);
          transform: translateX(-150%) skewX(-18deg);
          pointer-events: none;
        }
        .m-card:hover::after { animation: mShimmer 0.75s ease; }
        .m-card:hover { transform: translateY(-7px) scale(1.01); box-shadow: 0 20px 44px rgba(5, 150, 105, 0.24), 0 6px 16px rgba(6, 78, 59, 0.1) !important; border-color: #059669 !important; }
        .m-card:active { transform: translateY(-2px) scale(0.99); }
        .m-box-hover { background: linear-gradient(180deg, #ffffff 0%, #ecfdf5 100%) !important; border: 1.5px solid #6ee7b7 !important; box-shadow: 0 8px 24px rgba(5, 150, 105, 0.08) !important; transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.28s ease, border-color 0.28s ease; }
        .m-box-hover:hover { transform: translateY(-4px); box-shadow: 0 16px 34px rgba(16, 185, 129, 0.2), 0 4px 14px rgba(6, 78, 59, 0.08) !important; border-color: #059669 !important; }
        .m-pill-btn { transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease, filter 0.2s ease; }
        .m-pill-btn:hover { transform: translateY(-2px) scale(1.03); box-shadow: 0 8px 20px rgba(5, 150, 105, 0.32); }
        .m-pill-btn:active { transform: scale(0.97); }
      `}</style>

      {/* Compact Dark Header */}
      <header
        style={{
          background: 'linear-gradient(135deg, #041512 0%, #064e3b 65%, #065f46 100%)',
          padding: '28px 0 26px',
          color: '#fff',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div className="container">
          <div className="row align-items-center g-3">
            <div className="col-lg-6">
              <div className="d-flex align-items-center gap-2 mb-1">
                <span
                  style={{
                    padding: '3px 10px',
                    borderRadius: 99,
                    fontSize: 11,
                    fontWeight: 700,
                    background: 'rgba(16,185,129,0.18)',
                    color: '#6ee7b7',
                    border: '1px solid rgba(16,185,129,0.3)',
                  }}
                >
                  <i className="bi bi-cpu-fill me-1" />AI Match Engine
                </span>
                <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.65)' }}>
                  {allMatches.length} candidates • {highMatchesCount} high match • Top {topScore}%
                </span>
              </div>
              <h2 className="fw-bold mb-1 text-white" style={{ fontFamily: "'Sora',sans-serif", fontSize: '1.65rem' }}>
                Smart Item Matching
              </h2>
              <p className="mb-0" style={{ fontSize: '0.84rem', color: 'rgba(255,255,255,0.7)' }}>
                Compare item photos and multi-attribute similarity scores side-by-side.
              </p>
            </div>

            {/* Target Item Selector + New Report */}
            <div className="col-lg-6">
              <label style={{ fontSize: 11, fontWeight: 700, color: '#6ee7b7', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6, display: 'block' }}>
                Active Target Item
              </label>
              <div className="d-flex gap-2 flex-wrap flex-sm-nowrap">
                <div className="input-group rounded-3 overflow-hidden shadow-sm flex-grow-1" style={{ background: '#fff' }}>
                  <span className="input-group-text border-0 bg-white text-success ps-3 pe-1">
                    <i className="bi bi-crosshair"></i>
                  </span>
                  <select
                    className="form-select border-0 fw-semibold text-dark bg-white py-2"
                    style={{ fontSize: '0.86rem', boxShadow: 'none' }}
                    value={targetId}
                    onChange={(e) => setTargetId(e.target.value)}
                  >
                    {reports.map((r) => (
                      <option key={r.id || r._id} value={r.id || r._id}>
                        [{r.type?.toUpperCase()}] {r.itemName} — {r.zone} ({r.date})
                      </option>
                    ))}
                  </select>
                </div>
                <Link
                  to="/report"
                  className="btn d-inline-flex align-items-center justify-content-center gap-1.5 fw-bold text-nowrap px-3 py-2 rounded-3 m-pill-btn"
                  style={{
                    background: '#10b981',
                    color: '#fff',
                    fontSize: '0.85rem',
                    border: 'none',
                    boxShadow: '0 4px 14px rgba(16,185,129,0.35)',
                  }}
                >
                  <i className="bi bi-plus-lg"></i> New Report
                </Link>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Split View */}
      <main className="container mt-4">
        {notifyToast && (
          <div className={`alert alert-${notifyToast.type} alert-dismissible fade show rounded-3 mb-3 small shadow-sm`} role="alert">
            <i className={`bi ${notifyToast.type === 'success' ? 'bi-check-circle-fill' : 'bi-exclamation-triangle-fill'} me-2`}></i>
            {notifyToast.text}
            <button type="button" className="btn-close" onClick={() => setNotifyToast(null)}></button>
          </div>
        )}

        {/* Distinct Dark-Emerald Target Report Card */}
        {targetItem && (
          <div
            className="rounded-4 p-3 p-md-4 mb-3 m-target-hero"
            style={{ animation: 'mFadeUp 0.35s ease both' }}
          >
            <div style={{ position: 'absolute', top: -60, right: -40, width: 180, height: 180, borderRadius: '50%', background: 'rgba(16, 185, 129, 0.16)', filter: 'blur(24px)', pointerEvents: 'none' }} />
            <div className="row align-items-center g-3 position-relative" style={{ zIndex: 2 }}>
              <div className="col-lg-8">
                <div className="d-flex align-items-center gap-3 flex-wrap flex-sm-nowrap">
                  <div style={{ boxShadow: '0 0 24px rgba(16, 185, 129, 0.35)', borderRadius: 14 }}>
                    <ItemPhoto item={targetItem} width={116} height={116} radius={14} badge onPreview={setPreviewImg} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="d-flex align-items-center gap-2 flex-wrap mb-1.5">
                      <span
                        className="badge rounded-pill d-inline-flex align-items-center gap-1.5 px-2.5 py-1"
                        style={{
                          fontSize: 10,
                          fontWeight: 800,
                          letterSpacing: '0.06em',
                          background: 'rgba(16, 185, 129, 0.22)',
                          color: '#6ee7b7',
                          border: '1px solid rgba(52, 211, 153, 0.5)',
                          animation: 'mPulseGlow 2.4s infinite',
                        }}
                      >
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#34d399' }} />
                        YOUR REPORT • ACTIVE TARGET
                      </span>
                      <span
                        className="badge rounded-pill"
                        style={{ background: 'rgba(255,255,255,0.12)', color: '#a7f3d0', fontSize: 11, fontWeight: 600 }}
                      >
                        Matching {targetItem.type === 'lost' ? 'FOUND' : 'LOST'} items
                      </span>
                    </div>
                    <h3 className="fw-bold text-white mb-1.5" style={{ fontFamily: "'Sora',sans-serif" }}>
                      {targetItem.itemName}
                    </h3>
                    <div className="d-flex flex-wrap gap-1.5 mb-1.5">
                      <span className="badge rounded-pill fw-medium" style={{ background: 'rgba(255,255,255,0.1)', color: '#ecfdf5', border: '1px solid rgba(255,255,255,0.16)' }}>
                        <i className="bi bi-tag me-1 text-success"></i>{targetItem.category || 'General'}
                      </span>
                      {targetItem.color && (
                        <span className="badge rounded-pill fw-medium" style={{ background: 'rgba(255,255,255,0.1)', color: '#ecfdf5', border: '1px solid rgba(255,255,255,0.16)' }}>
                          <i className="bi bi-palette me-1 text-success"></i>{targetItem.color}
                        </span>
                      )}
                      <span className="badge rounded-pill fw-medium" style={{ background: 'rgba(255,255,255,0.1)', color: '#ecfdf5', border: '1px solid rgba(255,255,255,0.16)' }}>
                        <i className="bi bi-geo-alt me-1 text-success"></i>{targetItem.zone || 'Campus'}
                      </span>
                      <span className="badge rounded-pill fw-medium" style={{ background: 'rgba(255,255,255,0.1)', color: '#ecfdf5', border: '1px solid rgba(255,255,255,0.16)' }}>
                        <i className="bi bi-calendar3 me-1 text-success"></i>{targetItem.date}
                      </span>
                    </div>
                    {targetItem.description && (
                      <p className="small mb-0" style={{ color: 'rgba(236, 253, 245, 0.78)', lineHeight: 1.45 }}>
                        {targetItem.description}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Right KPIs */}
              <div className="col-lg-4">
                <div className="row g-2 text-center p-3 rounded-4" style={{ background: 'rgba(2, 16, 12, 0.55)', border: '1px solid rgba(52, 211, 153, 0.35)' }}>
                  <div className="col-4">
                    <div className="fw-bold text-white fs-4" style={{ fontFamily: "'Sora',sans-serif" }}>{allMatches.length}</div>
                    <div style={{ fontSize: 11, color: '#a7f3d0', fontWeight: 600 }}>Candidates</div>
                  </div>
                  <div className="col-4" style={{ borderLeft: '1px solid rgba(52,211,153,0.25)', borderRight: '1px solid rgba(52,211,153,0.25)' }}>
                    <div className="fw-bold fs-4" style={{ fontFamily: "'Sora',sans-serif", color: '#34d399' }}>{highMatchesCount}</div>
                    <div style={{ fontSize: 11, color: '#a7f3d0', fontWeight: 600 }}>High Match</div>
                  </div>
                  <div className="col-4">
                    <div className="fw-bold fs-4" style={{ fontFamily: "'Sora',sans-serif", color: '#fbbf24' }}>{topScore}%</div>
                    <div style={{ fontSize: 11, color: '#a7f3d0', fontWeight: 600 }}>Top Score</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Search & Filters */}
        <div
          className="rounded-4 p-3 shadow-sm mb-4 m-box-hover"
          style={{ animation: 'mFadeUp 0.35s ease 0.05s both' }}
        >
          <div className="row g-2 align-items-center">
            <div className="col-md-5">
              <div className="input-group input-group-sm">
                <span className="input-group-text border-0 ps-3" style={{ background: '#ecfdf5' }}>
                  <i className="bi bi-search text-success"></i>
                </span>
                <input
                  type="text"
                  className="form-control border-0 py-2"
                  style={{ background: '#ecfdf5' }}
                  placeholder="Search item, brand, zone…"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
            <div className="col-6 col-md-4">
              <select
                className="form-select form-select-sm border-0 py-2 fw-medium"
                style={{ background: '#ecfdf5', color: '#065f46' }}
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
              >
                <option value="all">All Categories</option>
