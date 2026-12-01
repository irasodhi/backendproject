import React, { useState, useEffect, useRef } from 'react';
import { getClaimPin } from './QRPassModal';

export default function QRScanModal({ claim, onClose, onVerifySuccess }) {
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [scanResult, setScanResult] = useState(null); // { ok: boolean, message: string }
  const [completing, setCompleting] = useState(false);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);

  const expectedPin = getClaimPin(claim);
  const expectedId = String(claim?.claimId || claim?.id || claim?._id || '');

  const stopCamera = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const verifyCode = (rawValue) => {
    const val = String(rawValue || '').trim();
    if (!val) return;

    // Supports either raw 6-digit PIN or CAMPUSFIND-PASS:<id>:<pin>
    let matched = false;
    if (val === expectedPin) {
      matched = true;
    } else if (val.startsWith('CAMPUSFIND-PASS:')) {
      const parts = val.split(':');
      const scannedId = parts[1] || '';
      const scannedPin = parts[2] || '';
      if (scannedPin === expectedPin && (!expectedId || scannedId === expectedId)) {
        matched = true;
      }
    }

    if (matched) {
      stopCamera();
      setScanResult({
        ok: true,
        message: `Verified! Claimant's QR Pass matches ${claim.itemName || 'this item'} (PIN ${expectedPin}).`,
      });
    } else {
      setScanResult({
        ok: false,
        message: 'QR code or PIN does not match this claim. Please ask the claimant to show their official QR Pass.',
      });
    }
  };

  const startCamera = async () => {
    setCameraError('');
    setScanResult(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera access is not supported in this browser. Enter the 6-digit PIN below instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 100);

      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        timerRef.current = setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes && codes.length > 0 && codes[0].rawValue) {
              verifyCode(codes[0].rawValue);
            }
          } catch {
            // ignore frame detection errors
          }
        }, 500);
      } else {
        setCameraError('Live QR auto-decode is unavailable in this browser. You can still enter the 6-digit PIN shown on the claimant’s pass.');
      }
    } catch {
      setCameraError('Unable to access camera. Please allow camera permission or enter the 6-digit PIN below.');
      stopCamera();
    }
  };

  const handleCompleteHandover = async () => {
    if (!onVerifySuccess) return;
    setCompleting(true);
    try {
      await onVerifySuccess(claim);
      onClose();
    } finally {
      setCompleting(false);
    }
  };

  if (!claim) return null;

  return (
    <div className="modal show d-block" tabIndex="-1" style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)', zIndex: 1055 }}>
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content p-4" style={{ background: '#07221c', border: '1px solid rgba(16, 185, 129, 0.45)', borderRadius: '22px', color: '#fff' }}>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <span className="badge rounded-pill px-3 py-1.5" style={{ background: 'rgba(16,185,129,0.18)', color: '#6ee7b7', border: '1px solid rgba(16,185,129,0.4)' }}>
              <i className="bi bi-qr-code-scan me-1"></i>Finder Handover Scanner
            </span>
            <button
              type="button"
              className="btn-close btn-close-white"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              aria-label="Close"
            ></button>
          </div>

          <h4 className="fw-bold text-white mb-1 text-center" style={{ fontFamily: "'Sora', sans-serif" }}>
            Scan Claimant QR Pass
          </h4>
          <p className="small text-white-50 text-center mb-3">
            Scan {claim.claimantName || 'the claimant'}’s QR Pass or enter their 6-digit handover PIN before returning <strong>{claim.itemName || 'the item'}</strong>.
          </p>

          {/* Camera Viewport */}
          {cameraActive ? (
            <div className="rounded-4 overflow-hidden mb-3 position-relative" style={{ background: '#000', border: '2px solid rgba(16,185,129,0.5)', height: 220 }}>
              <video ref={videoRef} muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  pointerEvents: 'none',
                }}
              >
                <div style={{ width: 140, height: 140, border: '2px dashed #34d399', borderRadius: 16 }} />
              </div>
              <button
                type="button"
                className="btn btn-sm btn-dark position-absolute top-0 end-0 m-2 rounded-pill px-3"
                onClick={stopCamera}
              >
                Stop Camera
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn w-100 py-3 mb-3 rounded-4 d-flex flex-column align-items-center justify-content-center gap-1"
              onClick={startCamera}
              style={{
                background: 'rgba(16,185,129,0.12)',
                border: '1px dashed rgba(16,185,129,0.45)',
                color: '#6ee7b7',
              }}
            >
              <i className="bi bi-camera-video-fill fs-3"></i>
              <span className="fw-bold small">Open Camera to Scan QR</span>
            </button>
          )}

          {cameraError && (
            <div className="alert alert-warning py-2 small rounded-3 mb-3">
              <i className="bi bi-exclamation-triangle me-1"></i>{cameraError}
            </div>
          )}

          {/* Manual PIN / QR Payload Fallback */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              verifyCode(manualInput);
            }}
            className="mb-3"
          >
            <label className="form-label small text-white-50 fw-semibold">Or enter 6-digit Handover PIN</label>
            <div className="input-group">
              <input
                type="text"
                className="form-control bg-dark text-white border-secondary"
                placeholder="e.g. 482910"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
              />
              <button type="submit" className="btn btn-success fw-semibold px-3">
                Verify
              </button>
            </div>
          </form>

          {/* Verification Result */}
          {scanResult && (
            <div className={`alert ${scanResult.ok ? 'alert-success' : 'alert-danger'} py-2.5 small rounded-3 mb-3`}>
              <i className={`bi ${scanResult.ok ? 'bi-check-circle-fill' : 'bi-x-circle-fill'} me-1`}></i>
              {scanResult.message}
            </div>
          )}

          {scanResult?.ok && claim.status !== 'Returned' && (
            <button
              type="button"
              className="btn btn-emerald-pill w-100 py-2.5 mb-2"
              disabled={completing}
              onClick={handleCompleteHandover}
            >
              <span>{completing ? 'Completing Handover…' : 'Confirm Handover & Mark Returned'}</span>
            </button>
          )}

          <button
            type="button"
            className="btn btn-outline-light w-100 rounded-pill py-2"
            onClick={() => {
              stopCamera();
              onClose();
            }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

