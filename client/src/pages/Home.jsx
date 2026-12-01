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
            <span>🎉 Sophia S. verified &amp; recovered <strong>MacBook Air M2</strong> from Library</span>
          </div>
          <div className="ticker-item">
            <span className="ticker-badge">AI MATCH</span>
            <span>⚡ 96.0% similarity match for <strong>Black Nike Backpack</strong> in Zone 2</span>
          </div>
          <div className="ticker-item">
            <span className="ticker-badge">NEW REPORT</span>
            <span>📍 Alex reported found <strong>AirPods Pro Case</strong> at Cafeteria</span>
          </div>
          <div className="ticker-item">
            <span className="ticker-badge">HANDOVER</span>
            <span>🤝 Verified handover scheduled for <strong>Casio Calculator</strong> at Admin Block</span>
          </div>
          <div className="ticker-item">
            <span className="ticker-badge">LIVE RECOVERY</span>
            <span>🎉 Sophia S. verified &amp; recovered <strong>MacBook Air M2</strong> from Library</span>
          </div>
          <div className="ticker-item">
            <span className="ticker-badge">AI MATCH</span>
            <span>⚡ 96.0% similarity match for <strong>Black Nike Backpack</strong> in Zone 2</span>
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
