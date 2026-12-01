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
                <option value="Electronics">Electronics</option>
                <option value="Bags">Bags</option>
                <option value="Wallets">Wallets</option>
                <option value="ID Cards">ID Cards</option>
                <option value="Keys">Keys</option>
                <option value="Books">Books</option>
                <option value="Accessories">Accessories</option>
              </select>
            </div>
            <div className="col-6 col-md-3">
              <select
                className="form-select form-select-sm border-0 py-2 fw-medium"
                style={{ background: '#ecfdf5', color: '#065f46' }}
                value={confidenceFilter}
                onChange={(e) => setConfidenceFilter(e.target.value)}
              >
                <option value="all">All Scores</option>
                <option value="high">High (70%+)</option>
                <option value="med">Moderate (45%+)</option>
              </select>
            </div>
          </div>
        </div>

        {/* 2-Column Balanced Results Grid */}
        {loading ? (
          <div className="rounded-4 p-5 text-center shadow-sm m-box-hover">
            <div className="spinner-border text-success" role="status"></div>
            <p className="text-muted small mt-2 mb-0">Analyzing campus reports…</p>
          </div>
        ) : filteredMatches.length === 0 ? (
          <div className="rounded-4 p-5 text-center shadow-sm m-box-hover">
            <div
              className="rounded-circle d-inline-flex align-items-center justify-content-center mx-auto mb-3"
              style={{ width: 60, height: 60, background: 'rgba(16,185,129,0.12)', color: '#059669' }}
            >
              <i className="bi bi-search fs-3"></i>
            </div>
            <h5 className="fw-bold text-dark mb-1" style={{ fontFamily: "'Sora',sans-serif" }}>
              No Candidate Matches Found
            </h5>
            <p className="text-muted small mb-0">
              Try clearing your search filters or selecting another target report.
            </p>
          </div>
        ) : (
          <div className="row g-3">
            {filteredMatches.map(({ candidate, score, breakdown, reasons }, idx) => {
              const isHigh = score >= 70;
              const isMed = score >= 45 && score < 70;
              const accentColor = isHigh ? '#059669' : isMed ? '#d97706' : '#dc2626';
              const badgeBg = isHigh ? '#d1fae5' : isMed ? '#fef3c7' : '#fee2e2';
              const badgeText = isHigh ? '#065f46' : isMed ? '#92400e' : '#991b1b';
              const cId = candidate.id || candidate._id;
              const isExpanded = expandedCard === cId;

              const metricBars = [
                { label: 'Title NLP', pct: breakdown.name.matchPct },
                { label: 'Zone Proximity', pct: breakdown.location.matchPct },
                { label: 'Category', pct: breakdown.category.matchPct },
                { label: 'Color Tone', pct: breakdown.color.matchPct },
                { label: 'Date Decay', pct: breakdown.date.matchPct },
                { label: 'Traits NLP', pct: breakdown.description.matchPct },
              ];

              return (
                <div
                  key={cId}
                  className="col-lg-6"
                  style={{ animation: `mFadeUp 0.35s ease ${idx * 0.05}s both` }}
                >
                  <div className="rounded-4 p-3 p-md-4 shadow-sm m-card h-100 d-flex flex-column">
                    <div className="d-flex flex-column flex-sm-row gap-3 flex-grow-1">
                      {/* Candidate Picture */}
                      <ItemPhoto
                        item={candidate}
                        width={124}
                        height={124}
                        radius={14}
                        badge
                        onPreview={() =>
                          setPreviewImg({
                            item: candidate,
                            src: candidate.image,
                            title: candidate.itemName,
                            matchData: { score, breakdown, reasons },
                          })
                        }
                      />

                      {/* Details */}
                      <div className="flex-grow-1" style={{ minWidth: 0 }}>
                        <div className="d-flex justify-content-between align-items-start gap-2">
                          <div style={{ minWidth: 0 }}>
                            <h5 className="fw-bold text-dark mb-1 text-truncate" style={{ fontFamily: "'Sora',sans-serif" }}>
                              {candidate.itemName}
                            </h5>
                            <div className="d-flex flex-wrap gap-2 small text-muted mb-2">
                              <span><i className="bi bi-tag text-success me-1"></i>{candidate.category}</span>
                              <span><i className="bi bi-geo-alt text-success me-1"></i>{candidate.zone}</span>
                              <span><i className="bi bi-calendar3 text-success me-1"></i>{candidate.date}</span>
                              {candidate.color && <span><i className="bi bi-palette text-success me-1"></i>{candidate.color}</span>}
                            </div>
                          </div>

                          {/* Animated Circular Score Ring */}
                          <div className="text-center flex-shrink-0">
                            <div style={{ position: 'relative', width: 58, height: 58, margin: '0 auto' }}>
                              <svg viewBox="0 0 60 60" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
                                <circle cx="30" cy="30" r="24" fill="none" stroke="#d1fae5" strokeWidth="5" />
                                <circle
                                  cx="30"
                                  cy="30"
                                  r="24"
                                  fill="none"
                                  stroke={accentColor}
                                  strokeWidth="5"
                                  strokeLinecap="round"
                                  strokeDasharray="150.8"
                                  strokeDashoffset={150.8 - (score / 100) * 150.8}
                                  style={{ transition: 'stroke-dashoffset 0.7s ease', filter: `drop-shadow(0 0 4px ${accentColor}66)` }}
                                />
                              </svg>
                              <div
                                style={{
                                  position: 'absolute',
                                  inset: 0,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontFamily: "'Sora',sans-serif",
                                  fontWeight: 800,
                                  fontSize: 13,
                                  color: accentColor,
                                }}
                              >
                                {score}%
                              </div>
                            </div>
                            <span
                              className="badge rounded-pill mt-1"
                              style={{ background: badgeBg, color: badgeText, fontSize: '0.62rem', fontWeight: 700 }}
                            >
                              {isHigh ? 'HIGH MATCH' : isMed ? 'MODERATE' : 'LOW MATCH'}
                            </span>
                          </div>
                        </div>

                        {candidate.description && (
                          <p className="small text-muted mb-2" style={{ lineHeight: 1.5 }}>
                            {candidate.description}
                          </p>
                        )}

                        {/* Reasons */}
                        <div className="d-flex flex-wrap gap-1.5 mb-2">
                          {reasons.map((r, rIdx) => (
                            <span
                              key={rIdx}
                              className="badge rounded-pill"
                              style={{
                                background: '#ecfdf5',
                                color: '#065f46',
                                border: '1px solid #a7f3d0',
                                fontSize: '0.7rem',
                                fontWeight: 500,
                                padding: '4px 9px',
                              }}
                            >
                              <i className="bi bi-check2 text-success me-1"></i>{r}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Expandable Similarity Breakdown */}
                    {isExpanded && (
                      <div className="p-3 rounded-3 mt-3" style={{ background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
                        <div className="row g-2.5">
                          {metricBars.map((bar) => (
                            <div key={bar.label} className="col-6 col-md-4">
                              <div className="d-flex justify-content-between align-items-center mb-1" style={{ fontSize: '0.73rem' }}>
                                <span className="text-muted">{bar.label}</span>
                                <strong className="text-dark">{bar.pct}%</strong>
                              </div>
                              <div style={{ height: 5, borderRadius: 99, background: '#d1fae5', overflow: 'hidden' }}>
                                <div
                                  style={{
                                    width: `${bar.pct}%`,
                                    height: '100%',
                                    borderRadius: 99,
                                    background: bar.pct >= 70 ? '#10b981' : bar.pct >= 40 ? '#f59e0b' : '#94a3b8',
                                    transition: 'width 0.4s ease',
                                  }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Card Footer */}
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3 pt-3 border-top border-success-subtle">
                      <button
                        type="button"
                        className="btn btn-sm btn-link text-decoration-none text-muted px-0 fw-medium"
                        onClick={() => setExpandedCard(isExpanded ? null : cId)}
                      >
                        <i className={`bi ${isExpanded ? 'bi-chevron-up' : 'bi-sliders'} me-1 text-success`}></i>
                        {isExpanded ? 'Hide Score Breakdown' : 'View Score Breakdown'}
                      </button>

                      {candidate.type === 'found' ? (
                        <button
                          type="button"
                          className="btn btn-emerald-pill btn-sm px-4 m-pill-btn"
                          onClick={() => setClaimTarget(candidate)}
                        >
                          <span>Claim This Item</span> <i className="bi bi-shield-check ms-1"></i>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={`btn btn-sm rounded-pill px-4 m-pill-btn ${
                            notifiedIds[cId] ? 'btn-success' : 'btn-outline-primary'
                          }`}
                          disabled={notifyingId === cId || notifiedIds[cId]}
                          onClick={() => handleNotifyOwner(candidate)}
                        >
                          <i className={`bi ${notifiedIds[cId] ? 'bi-check-circle-fill' : 'bi-bell-fill'} me-1`}></i>
                          {notifyingId === cId
                            ? 'Notifying…'
                            : notifiedIds[cId]
                            ? 'Owner Notified'
                            : 'Notify Owner'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Neural Match & Photo Inspector Modal */}
        {previewImg && (() => {
          const md = previewImg.matchData;
          const sc = md?.score ?? 100;
          const tier = sc >= 70 ? 'high' : sc >= 45 ? 'med' : 'low';
          const palette = {
            high: {
              color: 'var(--emerald-primary, #00e676)',
              textShadow: '0 0 18px rgba(0,230,118,0.75)',
              stop1: '#00e676',
              stop2: '#00f0ff',
              grad: 'linear-gradient(90deg, #10b981, #00e676, #00f0ff)',
              label: 'MATCH FOUND',
              tierClass: 'tier-high',
            },
            med: {
              color: '#38bdf8',
              textShadow: '0 0 18px rgba(56,189,248,0.75)',
              stop1: '#38bdf8',
              stop2: '#818cf8',
              grad: 'linear-gradient(90deg, #0284c7, #38bdf8, #818cf8)',
              label: 'PROBABLE MATCH',
              tierClass: 'tier-med',
            },
            low: {
              color: '#f43f5e',
              textShadow: '0 0 18px rgba(244,63,94,0.75)',
              stop1: '#f43f5e',
              stop2: '#fb7185',
              grad: 'linear-gradient(90deg, #e11d48, #f43f5e, #fda4af)',
              label: 'LOW MATCH',
              tierClass: 'tier-low',
            },
          }[tier];

          const circumference = 414.7;
          const strokeOffset = circumference - (sc / 100) * circumference;

          const weights = md
            ? [
                { icon: 'bi-award-fill', label: 'Brand & Name NLP (25% max)', pct: md.breakdown.name.matchPct },
                { icon: 'bi-geo-alt-fill', label: 'Campus Zone Proximity (20% max)', pct: md.breakdown.location.matchPct },
                { icon: 'bi-tag-fill', label: 'Category & Device (20% max)', pct: md.breakdown.category.matchPct },
                { icon: 'bi-palette-fill', label: 'Color Similarity (15% max)', pct: md.breakdown.color.matchPct },
                { icon: 'bi-calendar-event-fill', label: 'Date Interval (10% max)', pct: md.breakdown.date.matchPct },
                { icon: 'bi-body-text', label: 'Semantic Description NLP (10% max)', pct: md.breakdown.description.matchPct },
              ]
            : [];

          return (
            <div
              className="modal show d-block"
              tabIndex="-1"
              onClick={() => setPreviewImg(null)}
              style={{ background: 'rgba(2, 12, 10, 0.84)', backdropFilter: 'blur(8px)', zIndex: 1060 }}
            >
              <div className="modal-dialog modal-dialog-centered modal-xl" onClick={(e) => e.stopPropagation()}>
                <div className="simulator-container p-4 p-md-5 w-100 border-0 shadow-lg" style={{ animation: 'mFadeUp 0.28s ease both' }}>
                  <div className="sim-ambient-glow sim-glow-1"></div>
                  <div className="sim-ambient-glow sim-glow-2"></div>

                  <div className="d-flex justify-content-between align-items-center mb-4 position-relative" style={{ zIndex: 3 }}>
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <span className="sim-live-badge">
                        <span className="radar-pulse"></span>
                        <i className="bi bi-cpu-fill me-1"></i>NEURAL PHOTO INSPECTOR
                      </span>
                      <span className="badge rounded-pill bg-dark border border-success-subtle text-success extra-small">
                        <i className="bi bi-activity me-1"></i>{previewImg.item?.type?.toUpperCase() || 'ITEM'}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn-close btn-close-white"
                      onClick={() => setPreviewImg(null)}
                      aria-label="Close"
                    ></button>
                  </div>

                  <div className="row align-items-center g-4 position-relative" style={{ zIndex: 3 }}>
                    {/* Left: Item Photo + Score Ring */}
                    <div className={md ? 'col-lg-5 text-center' : 'col-12 text-center'}>
                      <div
                        className="rounded-4 overflow-hidden mb-3 mx-auto"
                        style={{
                          background: '#020b09',
                          border: `1px solid ${palette.stop1}55`,
                          boxShadow: `0 0 28px ${palette.stop1}25`,
                          maxHeight: md ? 250 : 440,
                        }}
                      >
                        <img
                          src={previewImg.src}
                          alt={previewImg.title || 'Item'}
                          style={{ width: '100%', maxHeight: md ? 250 : 440, objectFit: 'contain', display: 'block' }}
                        />
                      </div>

                      <h4 className="fw-bold text-white mb-1" style={{ fontFamily: "'Sora', sans-serif" }}>
                        {previewImg.title || 'Item Photo'}
                      </h4>
                      {previewImg.item && (
                        <p className="small text-light opacity-75 mb-3">
                          {previewImg.item.category} • {previewImg.item.zone} • {previewImg.item.date}
                        </p>
                      )}

                      {md && (
                        <div className="sim-hud-center">
                          <div className="sim-score-ring">
                            <svg className="sim-svg-meter" viewBox="0 0 160 160">
                              <defs>
                                <linearGradient id="modalMeterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                  <stop offset="0%" stopColor={palette.stop1} />
                                  <stop offset="100%" stopColor={palette.stop2} />
                                </linearGradient>
                              </defs>
                              <circle cx="80" cy="80" r="66" className="sim-svg-bg" />
                              <circle
                                cx="80"
                                cy="80"
                                r="66"
                                className="sim-svg-bar"
                                style={{
                                  strokeDasharray: '414.7',
                                  strokeDashoffset: strokeOffset,
                                  stroke: 'url(#modalMeterGrad)',
                                  filter: `drop-shadow(0 0 10px ${palette.stop1})`,
                                  transition: 'all 0.65s cubic-bezier(0.4, 0, 0.2, 1)',
                                }}
                              />
                            </svg>

                            <div className="sim-hud-core">
                              <div className="sim-num" style={{ color: palette.color, textShadow: palette.textShadow }}>
                                {sc}%
                              </div>
                              <span className="sim-conf-label">CONFIDENCE</span>
                              <span className={`sim-status-pill ${palette.tierClass}`}>
                                {palette.label}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right: 6-Factor Animated Neural Weights */}
                    {md && (
                      <div className="col-lg-7">
                        <div className="sim-breakdown-glass-panel">
                          <div className="d-flex justify-content-between align-items-center mb-3">
                            <h6 className="fw-bold text-white mb-0" style={{ fontFamily: "'Sora', sans-serif", fontSize: '0.92rem' }}>
                              <i className="bi bi-pie-chart text-success me-2"></i>Multi-Attribute Mathematical Weights
                            </h6>
                            <span className="badge rounded-pill" style={{ background: 'rgba(0,230,118,0.15)', color: '#6ee7b7', border: '1px solid rgba(0,230,118,0.3)', fontSize: '0.7rem' }}>
                              100% Total
                            </span>
                          </div>

                          {weights.map((w, wIdx) => (
                            <div key={w.label} className={`sim-weight-bar-item ${wIdx === weights.length - 1 ? 'mb-0' : ''}`}>
                              <div className="sim-weight-header">
                                <span><i className={`bi ${w.icon} text-success me-1`}></i>{w.label}</span>
                                <span className="sim-val-badge" style={{ color: palette.color }}>{w.pct}% match</span>
                              </div>
                              <div className="sim-progress-track">
                                <div
                                  className="sim-progress-fill"
                                  style={{
                                    width: `${Math.max(4, w.pct)}%`,
                                    background: palette.grad,
                                    transition: 'all 0.7s ease',
                                  }}
                                ></div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Zero Knowledge Claim Modal */}
        {claimTarget && (
          <div className="modal show d-block" tabIndex="-1" style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)' }}>
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content border-0 shadow-lg rounded-4 overflow-hidden" style={{ background: '#ffffff' }}>
                <div className="modal-header border-0 p-4 pb-2" style={{ background: '#041512', color: '#fff' }}>
                  <div className="d-flex align-items-center gap-2">
                    <div className="rounded-circle d-flex align-items-center justify-content-center" style={{ width: '36px', height: '36px', background: 'rgba(0,230,118,0.2)', color: 'var(--emerald-primary)' }}>
                      <i className="bi bi-shield-lock-fill"></i>
                    </div>
                    <div>
                      <h5 className="modal-title fw-bold text-white mb-0" style={{ fontFamily: "'Sora',sans-serif" }}>
                        Zero-Knowledge Claim Verification
                      </h5>
                      <small className="text-white-50">Private ownership verification</small>
                    </div>
                  </div>
                  <button type="button" className="btn-close btn-close-white" onClick={() => setClaimTarget(null)}></button>
                </div>

                <div className="modal-body p-4">
                  <div className="d-flex align-items-center gap-3 p-3 rounded-3 mb-3" style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <ItemPhoto item={claimTarget} width={64} height={64} radius={10} onPreview={setPreviewImg} />
                    <div>
                      <div className="fw-bold text-dark">{claimTarget.itemName}</div>
                      <div className="small text-muted">{claimTarget.zone} • {claimTarget.date}</div>
                    </div>
                  </div>

                  <p className="text-muted small mb-3">
                    To protect belongings, provide private hidden identifiers (e.g. engravings, lockscreen wallpaper, serial number, interior contents) for <strong>{claimTarget.itemName}</strong>.
                  </p>

                  {claimFeedback && (
                    <div className={`alert alert-${claimFeedback.type} py-2 small`}>
                      {claimFeedback.message}
                    </div>
                  )}

                  <form onSubmit={handleClaimSubmit}>
                    <div className="mb-3">
                      <label className="form-label small fw-bold text-dark">Secret Ownership Proof *</label>
                      <textarea
                        rows="3"
                        className="form-control"
                        placeholder="e.g. Laptop sticker has 'GitHub Universe 2024'; inside compartment has a silver flash drive..."
                        value={claimProof}
                        onChange={(e) => setClaimProof(e.target.value)}
                        required
                      ></textarea>
                    </div>

                    <div className="d-flex justify-content-end gap-2">
                      <button type="button" className="btn btn-outline-secondary rounded-pill px-3" onClick={() => setClaimTarget(null)}>
                        Cancel
                      </button>
                      <button type="submit" className="btn btn-emerald-pill px-4" disabled={claimSubmitting || !claimProof.trim()}>
                        <span>{claimSubmitting ? 'Submitting…' : 'Submit Claim'}</span>
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
