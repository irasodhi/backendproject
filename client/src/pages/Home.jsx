import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ReportsAPI } from '../services/api';

const DEFAULT_IMAGES = {
  Bags: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=600&q=80",
  Electronics: "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=600&q=80",
  Wallets: "https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=600&q=80",
  "ID Cards": "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=600&q=80",
  Keys: "https://images.unsplash.com/photo-1582139329536-e7284fece509?auto=format&fit=crop&w=600&q=80",
  Books: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=600&q=80",
  Accessories: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80",
  Clothing: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=600&q=80",
  Other: "https://images.unsplash.com/photo-1584438784894-089d6a62b8fa?auto=format&fit=crop&w=600&q=80"
};

export default function Home() {
  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [stats, setStats] = useState({ total: 0, lost: 0, found: 0 });
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [selectedCat, setSelectedCat] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const [repRes, statsRes] = await Promise.allSettled([
          ReportsAPI.getAll({ limit: 12 }),
          ReportsAPI.getStats()
        ]);

        if (repRes.status === 'fulfilled' && repRes.value.reports) {
          setReports(repRes.value.reports);
          const totalCount = repRes.value.reports.length;
          const lostCount = repRes.value.reports.filter(r => r.type === 'lost').length;
          const foundCount = repRes.value.reports.filter(r => r.type === 'found').length;
          setStats({ total: totalCount, lost: lostCount, found: foundCount });
        }

        if (statsRes.status === 'fulfilled' && statsRes.value.stats) {
          const s = statsRes.value.stats;
          setStats({
            total: (s.totalLost || 0) + (s.totalFound || 0),
            lost: s.totalLost || 0,
            found: s.totalFound || 0,
          });
        }
      } catch (err) {
        console.error('Error fetching data from MongoDB Atlas:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const filteredReports = reports.filter(item => {
    const q = searchTerm.toLowerCase().trim();
    const matchQ =
      !q ||
      item.itemName?.toLowerCase().includes(q) ||
      item.description?.toLowerCase().includes(q) ||
      item.zone?.toLowerCase().includes(q);
    const matchT = typeFilter === 'all' || item.type === typeFilter;
    const matchC = selectedCat === 'all' || item.category === selectedCat;
    return matchQ && matchT && matchC;
  });

  return (
    <div className="home-container">
      {/* ── Section 1: Hero Emerald ────────────────────────────── */}
      <section className="hero-emerald" id="hero-section">
        <div className="hero-orb hero-orb-1"></div>
        <div className="hero-orb hero-orb-2"></div>
        <div className="hero-grid-pattern"></div>

        <div className="container hero-content">
          <div className="row align-items-center g-5">
            <div className="col-lg-6">
              <div className="hero-preheading fade-in-up">
                <span className="badge-dot"></span> NEXT GENERATION AI INTELLIGENCE
              </div>
              <h1 className="hero-display-title fade-in-up delay-1">
                NEXT GENERATION<br />
                <span className="text-emerald-glow">CAMPUS RECOVERY</span><br />
                MANAGEMENT
              </h1>
              <p className="hero-description fade-in-up delay-2">
                The next-generation intelligence platform engineered to reunite campus communities with lost items instantly. Simple, fast, cloud-based, and powered by 5-factor similarity algorithms.
              </p>

              <div className="d-flex flex-wrap gap-3 mb-4 fade-in-up delay-3" id="hero-cta-buttons">
                {user ? (
                  <Link to="/dashboard" id="hero-main-cta" className="btn btn-emerald-pill btn-arrow-slide shadow-lg">
                    <span>GO TO DASHBOARD</span> <i className="bi bi-speedometer2"></i>
                  </Link>
                ) : (
                  <Link to="/report?type=lost" id="hero-main-cta" className="btn btn-emerald-pill btn-arrow-slide shadow-lg">
                    <span>SCHEDULE A REPORT</span> <i className="bi bi-arrow-right"></i>
                  </Link>
                )}
                <Link to="/report?type=found" className="btn btn-glass-pill btn-arrow-slide">
                  <span><i className="bi bi-plus-circle text-success me-1"></i>REPORT FOUND</span>
                </Link>
                <Link to="/matches" className="btn btn-glass-pill btn-arrow-slide">
                  <span><i className="bi bi-cpu text-info me-1"></i>EXPLORE MATCHES</span>
                </Link>
              </div>

              <div className="row g-3 fade-in-up delay-4">
                <div className="col-4">
                  <div className="hero-stat-box">
                    <div className="stat-num" id="stat-total">{stats.total}</div>
                    <div className="stat-label">Total Reports</div>
                  </div>
                </div>
                <div className="col-4">
                  <div className="hero-stat-box">
                    <div className="stat-num" id="stat-lost" style={{ color: '#f43f5e', textShadow: '0 0 16px rgba(244,63,94,0.4)' }}>
                      {stats.lost}
                    </div>
                    <div className="stat-label">Lost Reports</div>
                  </div>
                </div>
                <div className="col-4">
                  <div className="hero-stat-box">
                    <div className="stat-num" id="stat-found" style={{ color: 'var(--emerald-primary)' }}>
                      {stats.found}
                    </div>
                    <div className="stat-label">Found Reports</div>
                  </div>
                </div>
              </div>
            </div>

            {/* 3D Mockup */}
            <div className="col-lg-6">
              <div className="hero-mockup-wrapper" id="hero-mockup-container">
                <div className="hero-mockup-3d" id="hero-mockup-element">
                  <div className="mockup-alert-pill">
                    <span className="radar-pulse"></span>
                    <span>✨ Match Found: <strong>Black Nike Backpack (96%)</strong></span>
                  </div>

                  <div className="mockup-main-card">
                    <div className="mockup-radar-beam"></div>

                    <div className="mockup-header">
                      <div className="mockup-dots">
                        <span className="mockup-dot dot-red"></span>
                        <span className="mockup-dot dot-yellow"></span>
                        <span className="mockup-dot dot-green"></span>
                      </div>
                      <div className="small fw-semibold text-white opacity-75" style={{ fontFamily: "'Sora', sans-serif", fontSize: '0.75rem' }}>
                        <i className="bi bi-cpu text-success me-1"></i>Campus Neural Engine — Live Stream
                      </div>
                      <span className="badge rounded-pill" style={{ background: 'rgba(0,230,118,0.2)', color: 'var(--emerald-primary)', fontSize: '0.65rem', border: '1px solid rgba(0,230,118,0.4)' }}>
                        Online
                      </span>
                    </div>

                    <div className="mockup-body">
                      <div className="d-flex justify-content-between align-items-center mb-3">
                        <div className="small fw-bold text-white" style={{ fontFamily: "'Sora', sans-serif" }}>
                          <i className="bi bi-table text-success me-1"></i>Active Campus Reports
                        </div>
                        <div className="d-flex gap-2">
                          <span className="badge bg-dark border border-secondary text-white" style={{ fontSize: '0.65rem' }}>Zone: All</span>
                          <span className="badge bg-dark border border-secondary text-white" style={{ fontSize: '0.65rem' }}>Weight: 100%</span>
                        </div>
                      </div>

                      <table className="mockup-table">
                        <thead>
                          <tr>
                            <th>Item Name</th>
                            <th>Zone</th>
                            <th>Status</th>
                            <th>Confidence</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td>
                              <div className="d-flex align-items-center gap-2">
                                <i className="bi bi-backpack text-success"></i>
                                <span className="fw-semibold">Nike Backpack</span>
                              </div>
                            </td>
                            <td>Library 2F</td>
                            <td><span className="mockup-badge mockup-badge-match">Match Found</span></td>
                            <td className="text-success fw-bold">96.0%</td>
                          </tr>
                          <tr>
                            <td>
                              <div className="d-flex align-items-center gap-2">
                                <i className="bi bi-phone text-info"></i>
                                <span className="fw-semibold">iPhone 14 Pro</span>
                              </div>
                            </td>
                            <td>Cafeteria</td>
                            <td><span className="mockup-badge mockup-badge-active">Scanning</span></td>
                            <td className="text-info fw-bold">88.5%</td>
                          </tr>
                          <tr>
                            <td>
                              <div className="d-flex align-items-center gap-2">
                                <i className="bi bi-laptop text-warning"></i>
                                <span className="fw-semibold">MacBook Air M2</span>
                              </div>
                            </td>
                            <td>Library</td>
                            <td><span className="mockup-badge mockup-badge-match">Reunited</span></td>
                            <td className="text-success fw-bold">99.2%</td>
                          </tr>
                          <tr>
                            <td>
                              <div className="d-flex align-items-center gap-2">
                                <i className="bi bi-key text-white"></i>
                                <span className="fw-semibold">Dorm Keys #402</span>
                              </div>
                            </td>
                            <td>Sports Complex</td>
                            <td><span className="mockup-badge mockup-badge-active">Analyzing</span></td>
                            <td className="text-white-50 fw-bold">75.0%</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="mockup-curve-card">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="small fw-bold text-muted text-uppercase" style={{ fontSize: '0.7rem', letterSpacing: '0.04em' }}>
                        Match Probability Curve
                      </span>
                      <span className="badge rounded-pill" style={{ background: '#e8f5e9', color: '#059669', fontSize: '0.68rem', fontWeight: 700 }}>
                        +24.8%
                      </span>
                    </div>
                    <div className="curve-val mb-2">99.4% <span className="fs-6 text-muted fw-normal">Accuracy</span></div>

                    <svg viewBox="0 0 200 65" style={{ width: '100%', height: '55px', overflow: 'visible' }}>
                      <defs>
                        <linearGradient id="curveGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#00e676" stopOpacity="0.55" />
                          <stop offset="100%" stopColor="#00e676" stopOpacity="0.0" />
                        </linearGradient>
                      </defs>
                      <path d="M0,55 Q40,48 80,32 T160,12 T200,6 L200,65 L0,65 Z" fill="url(#curveGradient)" />
                      <path d="M0,55 Q40,48 80,32 T160,12 T200,6" fill="none" stroke="#00e676" strokeWidth="3.5" strokeLinecap="round" />
                      <circle cx="200" cy="6" r="4" fill="#00e676" stroke="#ffffff" strokeWidth="2" />
                    </svg>
                    <div className="d-flex justify-content-between small text-muted mt-1" style={{ fontSize: '0.65rem' }}>
                      <span>Reported</span>
                      <span>Extracted</span>
                      <span>Confidence Peak</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Section 2: Animated Recovery Ticker ────────────────── */}
      <div className="recovery-ticker-wrap">
        <div className="recovery-ticker-track">
          <div className="ticker-item">
            <span className="ticker-badge">LIVE RECOVERY</span>
            <span><i className="bi bi-check-circle-fill text-success me-1"></i>Sophia S. verified &amp; recovered <strong>MacBook Air M2</strong> from Library</span>
          </div>
          <div className="ticker-item">
            <span className="ticker-badge">AI MATCH</span>
            <span><i className="bi bi-cpu-fill text-success me-1"></i>96.0% similarity match for <strong>Black Nike Backpack</strong> in Zone 2</span>
          </div>
          <div className="ticker-item">
            <span className="ticker-badge">NEW REPORT</span>
            <span><i className="bi bi-geo-alt-fill text-info me-1"></i>Alex reported found <strong>AirPods Pro Case</strong> at Cafeteria</span>
          </div>
          <div className="ticker-item">
            <span className="ticker-badge">HANDOVER</span>
            <span><i className="bi bi-shield-check text-success me-1"></i>Verified handover scheduled for <strong>Casio Calculator</strong> at Admin Block</span>
          </div>
          <div className="ticker-item">
            <span className="ticker-badge">LIVE RECOVERY</span>
            <span><i className="bi bi-check-circle-fill text-success me-1"></i>Sophia S. verified &amp; recovered <strong>MacBook Air M2</strong> from Library</span>
          </div>
          <div className="ticker-item">
            <span className="ticker-badge">AI MATCH</span>
            <span><i className="bi bi-cpu-fill text-success me-1"></i>96.0% similarity match for <strong>Black Nike Backpack</strong> in Zone 2</span>
          </div>
        </div>
      </div>

      {/* Wave divider */}
      <div className="wave-divider-wrap">
        <svg viewBox="0 0 1440 80" preserveAspectRatio="none">
          <path fill="#ffffff" d="M0,32 C240,75 480,85 720,50 C960,15 1200,5 1440,32 L1440,80 L0,80 Z"></path>
        </svg>
      </div>

      {/* ── Section 3: Future of Campus Recovery ──────────────── */}
      <section className="section-future">
        <div className="container">
          <div className="text-center max-w-700 mx-auto mb-5">
            <span className="future-preheading">DELIVERING THE</span>
            <h2 className="future-main-heading">FUTURE OF CAMPUS RECOVERY</h2>
            <p className="text-muted fs-5">
              We are the next generation platform engineered to eliminate lost items on campus with autonomous multi-attribute similarity matching, instant owner alerts, and zero-knowledge verification.
            </p>
          </div>

          <div className="pipeline-flow-grid mb-5">
            <div className="pipeline-card">
              <span className="step-number">01</span>
              <div className="pipeline-icon-box"><i className="bi bi-file-earmark-plus"></i></div>
              <h5 className="fw-bold mb-2" style={{ fontFamily: "'Sora', sans-serif" }}>Instant Report</h5>
              <p className="small text-muted mb-0">Submit item details, category, color, campus zone, and photos in under 30 seconds.</p>
            </div>

            <div className="pipeline-card">
              <span className="step-number">02</span>
              <div className="pipeline-icon-box"><i className="bi bi-cpu"></i></div>
              <h5 className="fw-bold mb-2" style={{ fontFamily: "'Sora', sans-serif" }}>AI Vectorization</h5>
              <p className="small text-muted mb-0">Engine extracts metadata tokens, zone proximity indices, and description keywords.</p>
            </div>

            <div className="pipeline-card">
              <span className="step-number">03</span>
              <div className="pipeline-icon-box"><i className="bi bi-calculator"></i></div>
              <h5 className="fw-bold mb-2" style={{ fontFamily: "'Sora', sans-serif" }}>5-Factor Scoring</h5>
              <p className="small text-muted mb-0">Calculates mathematical similarity weights across category, zone, color, date, and text.</p>
            </div>

            <div className="pipeline-card">
              <span className="step-number">04</span>
              <div className="pipeline-icon-box"><i className="bi bi-shield-check"></i></div>
              <h5 className="fw-bold mb-2" style={{ fontFamily: "'Sora', sans-serif" }}>Secure Handover</h5>
              <p className="small text-muted mb-0">Verify hidden details securely, approve claims, and coordinate safe campus handovers.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Section 4: Recent Campus Reports Grid ─────────────── */}
      <section className="py-5" style={{ backgroundColor: 'var(--bg-main)' }}>
        <div className="container">
          <div className="d-flex justify-content-between align-items-center flex-wrap mb-4 gap-3">
            <div>
              <span className="badge rounded-pill mb-1" style={{ background: 'var(--mint-light)', color: '#059669', fontWeight: 700 }}>
                LIVE INVENTORY
              </span>
              <h2 className="fw-bold mb-1 text-dark" style={{ fontFamily: "'Sora', sans-serif" }}>
                Recent Campus Reports
              </h2>
              <p className="text-muted mb-0">Browse real-time lost and found submissions across all campus zones</p>
            </div>
            <div className="d-flex align-items-center gap-2">
              <Link to="/report?type=lost" className="btn btn-lost btn-sm px-3 shadow-sm">
                <i className="bi bi-plus-circle me-1"></i>Report Lost
              </Link>
              <Link to="/report?type=found" className="btn btn-found btn-sm px-3 shadow-sm">
                <i className="bi bi-plus-circle me-1"></i>Report Found
              </Link>
              <Link to="/matches" className="btn btn-emerald-pill btn-arrow-slide py-2 px-3">
                <span>Match Engine</span> <i className="bi bi-arrow-right"></i>
              </Link>
            </div>
          </div>

          {/* Search bar & Type filter */}
          <div className="card p-3 mb-3 border-0 shadow-sm rounded-4" style={{ background: '#ffffff', border: '1px solid var(--border-color)!important' }}>
            <div className="row g-3 align-items-center">
              <div className="col-md-7 col-lg-8">
                <div className="input-group">
                  <span className="input-group-text bg-light border-0 text-muted ps-3"><i className="bi bi-search"></i></span>
                  <input
                    type="text"
                    className="form-control bg-light border-0 py-2.5"
                    placeholder="Search item name, keyword, brand (e.g. MacBook, Nike, ID)…"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
              </div>
              <div className="col-md-5 col-lg-4">
                <div className="d-flex align-items-center gap-1 bg-light p-1 rounded-pill">
                  <button
                    type="button"
                    className={`btn btn-sm rounded-pill fw-semibold flex-fill filter-type-btn ${typeFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setTypeFilter('all')}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm rounded-pill fw-semibold flex-fill filter-type-btn ${typeFilter === 'lost' ? 'active' : ''}`}
                    onClick={() => setTypeFilter('lost')}
                  >
                    <span className="badge-dot" style={{ background: '#f43f5e' }}></span> Lost
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm rounded-pill fw-semibold flex-fill filter-type-btn ${typeFilter === 'found' ? 'active' : ''}`}
                    onClick={() => setTypeFilter('found')}
                  >
                    <span className="badge-dot" style={{ background: '#00e676' }}></span> Found
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Category Explorer Strip */}
          <div className="mb-4">
            <div className="d-flex align-items-center justify-content-between mb-2 flex-wrap gap-2">
              <div className="d-flex align-items-center gap-2">
                <span className="badge-dot" style={{ background: 'var(--emerald-primary)' }}></span>
                <span className="small fw-bold text-uppercase text-dark" style={{ letterSpacing: '0.06em', fontSize: '0.78rem' }}>
                  Explore By Campus Category
                </span>
              </div>
              <span className="text-muted extra-small">Click any category for instant 1-click filtering</span>
            </div>
            <div className="cat-explorer-scroll-row" id="cat-explorer-strip">
              {[
                { key: 'all', label: 'All Items', icon: 'bi-grid-fill' },
                { key: 'Electronics', label: 'Electronics', icon: 'bi-laptop' },
                { key: 'Bags', label: 'Bags & Packs', icon: 'bi-backpack' },
                { key: 'Wallets', label: 'Wallets', icon: 'bi-wallet2' },
                { key: 'ID Cards', label: 'ID Cards', icon: 'bi-person-badge' },
                { key: 'Keys', label: 'Keys', icon: 'bi-key-fill' },
                { key: 'Books', label: 'Books', icon: 'bi-book-half' },
                { key: 'Accessories', label: 'Accessories', icon: 'bi-watch' },
              ].map(cat => (
                <div
                  key={cat.key}
                  className={`cat-explorer-chip ${selectedCat === cat.key ? 'active' : ''}`}
                  onClick={() => setSelectedCat(cat.key)}
                >
                  <span className="cat-icon-badge"><i className={`bi ${cat.icon}`}></i></span>
                  <span className="cat-label">{cat.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Reports Grid */}
          <div className="row g-4" id="recent-reports-grid">
            {loading ? (
              <div className="col-12 text-center py-5">
                <div className="spinner-border text-success" role="status"></div>
                <div className="text-muted small mt-2">Fetching live items from MongoDB Atlas…</div>
              </div>
            ) : filteredReports.length === 0 ? (
              <div className="col-12">
                <div className="card p-5 text-center border-0 shadow-sm rounded-4" style={{ background: '#ffffff' }}>
                  <div className="rounded-circle d-inline-flex align-items-center justify-content-center mx-auto mb-3" style={{ width: '64px', height: '64px', background: 'rgba(0,230,118,0.1)', color: '#059669' }}>
                    <i className="bi bi-search fs-3"></i>
                  </div>
                  <h5 className="fw-bold mb-1 text-dark" style={{ fontFamily: "'Sora', sans-serif" }}>No Items Found in MongoDB Atlas</h5>
                  <p className="text-muted small mb-4">No reports currently match your active filters or exist in the database.</p>
                  <button
                    type="button"
                    className="btn btn-emerald-pill btn-sm px-4 py-2 mx-auto"
                    onClick={() => { setSelectedCat('all'); setTypeFilter('all'); setSearchTerm(''); }}
                  >
                    <span>Reset All Filters</span> <i className="bi bi-arrow-clockwise ms-1"></i>
                  </button>
                </div>
              </div>
            ) : (
              filteredReports.slice(0, 12).map((item, idx) => {
                const isLost = item.type === 'lost';
                const defaultImg = DEFAULT_IMAGES[item.category] || DEFAULT_IMAGES.Other;
                const imgSrc = item.image || defaultImg;
                const isMine = user && item.postedByEmail && user.useremail &&
                  item.postedByEmail.toLowerCase().trim() === user.useremail.toLowerCase().trim();

                return (
                  <div key={item.id || item._id || idx} className="col-md-6 col-lg-4 mb-4">
                    <div className="modern-item-card fade-in-up">
                      <div className="modern-item-card-media">
                        <img
                          src={imgSrc}
                          className="modern-item-card-img"
                          alt={item.itemName}
                          loading="lazy"
                          onError={(e) => { e.currentTarget.src = defaultImg; }}
                        />
                        <span className={`floating-type-badge ${isLost ? 'type-lost' : 'type-found'}`}>
                          <i className={`bi ${isLost ? 'bi-exclamation-circle-fill' : 'bi-check-circle-fill'} me-1`}></i>
                          {isLost ? 'Lost Item' : 'Found Item'}
                        </span>
                        <span className="floating-category-badge">
                          <i className="bi bi-tag-fill text-success me-1"></i>{item.category}
                        </span>
                      </div>

                      <div className="modern-item-card-body">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <div className="modern-item-zone-tag">
                            <i className="bi bi-geo-alt-fill text-success"></i> {item.zone || 'Campus'}
                          </div>
                          <small className="text-muted extra-small">
                            <i className="bi bi-calendar3 me-1"></i>{item.date}
                          </small>
                        </div>
                        <h5 className="modern-item-title mt-2 mb-1 text-truncate" title={item.itemName}>
                          {item.itemName}
                        </h5>
                        <p className="modern-item-desc">
                          {item.description || 'No additional description provided.'}
                        </p>

                        <div className="d-flex align-items-center justify-content-between mt-auto pt-2 border-top">
                          <div className="extra-small text-muted text-truncate" style={{ maxWidth: '130px' }}>
                            {isMine ? (
                              <span className="badge bg-success-subtle text-success border border-success-subtle rounded-pill">
                                Your Report
                              </span>
                            ) : (
                              <span><i className="bi bi-person text-secondary me-1"></i>{item.postedBy || 'Student'}</span>
                            )}
                          </div>
                          <div>
                            {isMine ? (
                              <Link to={`/matches?id=${item.id || item._id}`} className="btn btn-sm btn-emerald-pill py-1.5 px-3 shadow-sm">
                                <span>Matches</span> <i className="bi bi-cpu"></i>
                              </Link>
                            ) : isLost ? (
                              <Link to={`/matches?id=${item.id || item._id}&action=notify`} className="btn btn-sm btn-found py-1.5 px-3 shadow-sm">
                                <i className="bi bi-bell-fill me-1"></i>Found This
                              </Link>
                            ) : (
                              <Link to={`/matches?id=${item.id || item._id}&action=claim`} className="btn btn-sm btn-emerald-pill py-1.5 px-3 shadow-sm">
                                <span>Claim</span> <i className="bi bi-shield-check"></i>
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* ── Section 5: Verified Campus Security Ecosystem ──────── */}
      <section className="ecosystem-section-emerald">
        <div className="container">
          <div className="text-center mb-5">
            <div
              className="d-inline-flex align-items-center gap-2 px-3 py-1.5 rounded-pill mb-3"
              style={{ background: 'rgba(0,230,118,0.12)', border: '1px solid rgba(0,230,118,0.35)', boxShadow: '0 0 20px rgba(0,230,118,0.2)' }}
            >
              <i className="bi bi-shield-fill-check text-success"></i>
              <span className="extra-small fw-bold text-uppercase" style={{ color: 'var(--emerald-primary)', letterSpacing: '0.08em', fontSize: '0.75rem' }}>
                Verified Campus Security Ecosystem
              </span>
            </div>
            <h2 className="fw-bold text-white mb-2" style={{ fontFamily: "'Sora', sans-serif", fontSize: 'clamp(1.75rem, 3.5vw, 2.35rem)', letterSpacing: '-0.02em' }}>
              Engineered For Speed, Precision &amp; Trust
            </h2>
            <p className="mx-auto text-light opacity-75 mb-0" style={{ maxWidth: '620px', fontSize: '0.95rem', lineHeight: 1.6 }}>
              Every report is indexed against our 5-factor similarity model to ensure rapid, authentic returns with complete privacy.
            </p>
          </div>

          <div className="row g-4">
            <div className="col-md-6 col-lg-3">
              <div className="ecosystem-card">
                <div className="ecosystem-icon-box"><i className="bi bi-shield-lock-fill"></i></div>
                <span className="ecosystem-badge-tag"><i className="bi bi-check-circle-fill"></i> 100% Private</span>
                <h5 className="ecosystem-card-title">Zero-Knowledge Proofs</h5>
                <p className="ecosystem-card-desc">
                  Hidden verification questions and secret identifiers prevent false claims and protect valuable student property.
                </p>
              </div>
            </div>

            <div className="col-md-6 col-lg-3">
              <div className="ecosystem-card">
                <div className="ecosystem-icon-box"><i className="bi bi-geo-alt-fill"></i></div>
                <span className="ecosystem-badge-tag"><i className="bi bi-diagram-3-fill"></i> Campus Topology</span>
                <h5 className="ecosystem-card-title">Zone Proximity AI</h5>
                <p className="ecosystem-card-desc">
                  Graph-weighted campus zone distance scoring detects items dropped between adjacent buildings and walking corridors.
                </p>
              </div>
            </div>

            <div className="col-md-6 col-lg-3">
              <div className="ecosystem-card">
                <div className="ecosystem-icon-box"><i className="bi bi-lightning-charge-fill"></i></div>
                <span className="ecosystem-badge-tag"><i className="bi bi-bell-fill"></i> Real-Time Alerts</span>
                <h5 className="ecosystem-card-title">Instant Match Engine</h5>
                <p className="ecosystem-card-desc">
                  Automated high-confidence alerts trigger the instant a matching probability score passes threshold, alerting both parties.
                </p>
              </div>
            </div>

            <div className="col-md-6 col-lg-3">
              <div className="ecosystem-card">
                <div className="ecosystem-icon-box"><i className="bi bi-qr-code-scan"></i></div>
                <span className="ecosystem-badge-tag"><i className="bi bi-calendar-check-fill"></i> Secure Handover</span>
                <h5 className="ecosystem-card-title">Safe Meet &amp; QR Pass</h5>
                <p className="ecosystem-card-desc">
                  Coordinate campus security booth handovers with built-in chat, time confirmation, and tamper-proof security QR passes.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
