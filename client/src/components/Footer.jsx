import React from 'react';

export default function Footer() {
  return (
    <footer>
      <div className="container">
        <div className="row g-4 align-items-center justify-content-between mb-4">
          <div className="col-md-6 text-center text-md-start">
            <div className="d-flex align-items-center gap-2 justify-content-center justify-content-md-start mb-2">
              <span className="brand-icon" style={{ width: '30px', height: '30px', fontSize: '0.95rem' }}>
                <i className="bi bi-search-heart"></i>
              </span>
              <strong className="text-white fs-5" style={{ fontFamily: "'Sora', sans-serif" }}>
                Campus<span style={{ color: 'var(--emerald-primary)' }}>Find</span>
              </strong>
            </div>
            <p className="small text-muted mb-0">
              Next generation intelligent matching platform. Built with modular client architecture, local storage, and multi-attribute similarity scoring.
            </p>
          </div>
          <div className="col-md-6 text-center text-md-end">
            <div
              className="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill"
              style={{ background: 'rgba(0,230,118,0.1)', border: '1px solid rgba(0,230,118,0.3)' }}
            >
              <span
                className="badge-dot"
                style={{
                  width: '8px',
                  height: '8px',
                  background: 'var(--emerald-primary)',
                  borderRadius: '50%',
                  boxShadow: '0 0 8px var(--emerald-primary)',
                }}
              ></span>
              <span className="small fw-semibold text-white">All Matching Systems Operational</span>
            </div>
          </div>
        </div>
        <div className="text-center pt-3 border-top border-secondary opacity-75 small">
          &copy; 2026 CampusFind. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
