import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer
      style={{
        background: '#031510',
        color: '#ecfdf5',
        borderTop: '1px solid rgba(52, 211, 153, 0.22)',
      }}
    >
      <style>{`
        .cf-min-link {
          color: #d1fae5;
          text-decoration: none;
          font-size: 0.85rem;
          font-weight: 500;
          transition: color 0.18s ease;
        }
        .cf-min-link:hover {
          color: #34d399;
        }
      `}</style>

      <div className="container py-3">
        <div className="d-flex flex-column flex-md-row align-items-center justify-content-between gap-2">
          <div style={{ fontSize: '0.82rem', color: '#a7f3d0', fontWeight: 500 }}>
            &copy; 2026 Campus Lost &amp; Found. All rights reserved.
          </div>

          <div className="d-flex flex-wrap align-items-center justify-content-center gap-4">
            <Link to="/" className="cf-min-link">Home</Link>
            <Link to="/report" className="cf-min-link">Report Item</Link>
            <Link to="/matches" className="cf-min-link">Match Engine</Link>
            <Link to="/dashboard" className="cf-min-link">Dashboard</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
