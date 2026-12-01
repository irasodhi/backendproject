import React from 'react';

export function getClaimPin(claim) {
  if (claim?.verificationPin || claim?.pin) {
    return String(claim.verificationPin || claim.pin);
  }
  const seed = String(claim?.claimId || claim?.id || claim?._id || 'CAMPUS');
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 900000;
  }
  return String(100000 + (Math.abs(hash) % 900000));
}

export default function QRPassModal({ claim, onClose }) {
  if (!claim) return null;

  const pin = getClaimPin(claim);
  const qrData = encodeURIComponent(`CAMPUSFIND-PASS:${claim.claimId || claim.id || claim._id || 'PASS'}:${pin}`);
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${qrData}&color=00e676&bgcolor=041512`;

  return (
    <div className="modal show d-block" tabIndex="-1" style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)' }}>
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content text-center p-4" style={{ background: '#07221c', border: '1px solid rgba(0, 230, 118, 0.4)', borderRadius: '22px', color: '#fff' }}>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <span className="badge rounded-pill px-3 py-1.5" style={{ background: 'rgba(0,230,118,0.2)', color: '#6ee7b7', border: '1px solid rgba(0,230,118,0.45)' }}>
              <i className="bi bi-shield-check me-1"></i>Official Security Pass
            </span>
            <button type="button" className="btn-close btn-close-white" onClick={onClose} aria-label="Close"></button>
          </div>

          <h4 className="fw-bold text-white mb-1" style={{ fontFamily: "'Sora', sans-serif" }}>
            Campus Recovery QR Pass
          </h4>
          <p className="small text-white-50 mb-4">
            Show this pass to campus security or the item finder upon handover.
          </p>

          <div className="p-3 rounded-4 mb-3 d-inline-block mx-auto" style={{ background: '#041512', border: '2px solid rgba(0,230,118,0.3)' }}>
            <img src={qrUrl} alt="Security Handover QR Pass" className="img-fluid rounded-3" style={{ width: '200px', height: '200px' }} />
          </div>

          <div className="p-3 rounded-3 mb-4" style={{ background: 'rgba(0, 230, 118, 0.08)', border: '1px dashed rgba(0, 230, 118, 0.35)' }}>
            <span className="extra-small text-white-50 text-uppercase d-block mb-1" style={{ letterSpacing: '0.05em' }}>
              6-Digit Handover Verification PIN
            </span>
            <div className="fs-2 fw-bold" style={{ letterSpacing: '0.25em', fontFamily: 'monospace', color: '#6ee7b7' }}>
              {pin}
            </div>
          </div>

          <div className="small text-white-50 text-start mb-4">
            <i className="bi bi-info-circle text-success me-1"></i>
            Meet only in designated campus public zones (Library Lobby, Security Desk, or Cafeteria) for safety.
          </div>

          <button className="btn btn-emerald-pill w-100 py-2.5" onClick={onClose}>
            <span>Done & Save Pass</span>
          </button>
        </div>
      </div>
    </div>
  );
}
