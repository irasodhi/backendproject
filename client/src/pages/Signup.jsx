import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Signup() {
  const { signup } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Password requirements calculation
  const reqLength = password.length >= 8;
  const reqLetter = /[a-zA-Z]/.test(password);
  const reqNumber = /[0-9]/.test(password);
  const reqSpecial = /[^a-zA-Z0-9]/.test(password);
  const strengthCount = [reqLength, reqLetter, reqNumber, reqSpecial].filter(Boolean).length;

  const strengthPct = (strengthCount / 4) * 100;
  const strengthColor =
    strengthCount <= 1 ? 'bg-danger' : strengthCount <= 3 ? 'bg-warning' : 'bg-success';
  const strengthText =
    strengthCount <= 1 ? 'Too Weak' : strengthCount <= 3 ? 'Medium Security' : 'Strong Security';

  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !password) {
      setError('Please fill out all required fields.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const res = await signup(name.trim(), email.trim(), password);
      if (res.success) {
        navigate('/dashboard');
      } else {
        setError(res.message || 'Registration failed.');
      }
    } catch (err) {
      setError(err.message || 'Error connecting to server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-body" style={{ minHeight: '85vh', display: 'flex', flexDirection: 'column' }}>
      <div className="container py-5 my-auto">
        <div className="row justify-content-center align-items-center">
          <div className="col-lg-5 col-md-8">
            <div className="card auth-card shadow-lg border-0 overflow-hidden fade-in-up">
              <div className="auth-header text-center text-white p-4">
                <div className="auth-avatar-icon mx-auto mb-3">
                  <i className="bi bi-shield-lock-fill fs-2"></i>
                </div>
                <h3 className="fw-bold mb-1">Create Secure Account</h3>
                <p className="mb-0 opacity-75 small">Register with a high-security password</p>
              </div>

              <div className="card-body p-4 p-md-5">
                {error && <div className="alert alert-danger py-2 mb-3 small">{error}</div>}

                <form onSubmit={handleSubmit} noValidate>
                  <div className="mb-3">
                    <label className="form-label fw-semibold text-dark small mb-1">Full Name</label>
                    <div className="input-group">
                      <span className="input-group-text border-end-0 text-muted" style={{ background: 'var(--bg-elevated)' }}>
                        <i className="bi bi-person"></i>
                      </span>
                      <input
                        type="text"
                        className="form-control border-start-0 ps-0"
                        placeholder="e.g. Alex Morgan"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold text-dark small mb-1">Email Address</label>
                    <div className="input-group">
                      <span className="input-group-text border-end-0 text-muted" style={{ background: 'var(--bg-elevated)' }}>
                        <i className="bi bi-envelope"></i>
                      </span>
                      <input
                        type="email"
                        className="form-control border-start-0 ps-0"
                        placeholder="alex@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="mb-2">
                    <label className="form-label fw-semibold text-dark small mb-1">Password</label>
                    <div className="input-group">
                      <span className="input-group-text border-end-0 text-muted" style={{ background: 'var(--bg-elevated)' }}>
                        <i className="bi bi-lock"></i>
                      </span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className="form-control border-start-0 border-end-0 ps-0"
                        placeholder="e.g. Alex@2026!"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className="input-group-text border-start-0 text-muted"
                        style={{ background: 'var(--bg-elevated)' }}
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                      </button>
                    </div>
                  </div>

                  {/* Password Security Box */}
                  <div id="password-strength-box" className="p-3 rounded-3 border mb-3" style={{ background: 'var(--bg-elevated)' }}>
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="extra-small fw-bold text-uppercase text-muted" style={{ letterSpacing: '0.04em' }}>
                        <i className="bi bi-shield-check me-1" style={{ color: 'var(--primary-color)' }}></i>Password Security
                      </span>
                      <span className="extra-small fw-bold" style={{ color: strengthCount >= 3 ? '#10b981' : '#ef4444' }}>
                        {strengthText}
                      </span>
                    </div>
                    <div className="progress mb-2" style={{ height: '5px' }}>
                      <div className={`progress-bar ${strengthColor}`} style={{ width: `${strengthPct}%`, transition: 'width 0.35s ease' }}></div>
                    </div>
                    <ul className="list-unstyled mb-0 extra-small">
                      <li className={reqLength ? 'text-success mb-1' : 'text-muted mb-1'}>
                        <i className={`bi ${reqLength ? 'bi-check-circle-fill' : 'bi-circle'} me-1`}></i>Minimum 8 characters
                      </li>
                      <li className={reqLetter ? 'text-success mb-1' : 'text-muted mb-1'}>
                        <i className={`bi ${reqLetter ? 'bi-check-circle-fill' : 'bi-circle'} me-1`}></i>At least 1 letter (a-z, A-Z)
                      </li>
                      <li className={reqNumber ? 'text-success mb-1' : 'text-muted mb-1'}>
                        <i className={`bi ${reqNumber ? 'bi-check-circle-fill' : 'bi-circle'} me-1`}></i>At least 1 number (0-9)
                      </li>
                      <li className={reqSpecial ? 'text-success' : 'text-muted'}>
                        <i className={`bi ${reqSpecial ? 'bi-check-circle-fill' : 'bi-circle'} me-1`}></i>At least 1 special character (@, !, #…)
                      </li>
                    </ul>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold text-dark small mb-1">Confirm Password</label>
                    <div className="input-group">
                      <span className="input-group-text border-end-0 text-muted" style={{ background: 'var(--bg-elevated)' }}>
                        <i className="bi bi-shield-lock"></i>
                      </span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className={`form-control border-start-0 ps-0 ${passwordsMatch ? 'is-valid' : passwordsMismatch ? 'is-invalid' : ''}`}
                        placeholder="Re-enter your password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                      />
                    </div>
                    {passwordsMismatch && <div className="text-danger extra-small mt-1">Passwords do not match</div>}
                    {passwordsMatch && <div className="text-success extra-small mt-1"><i className="bi bi-check-circle-fill me-1"></i>Passwords match</div>}
                  </div>

                  <div className="form-check mb-4">
                    <input className="form-check-input" type="checkbox" id="agreeTerms" defaultChecked required />
                    <label className="form-check-label small text-muted" htmlFor="agreeTerms">
                      I agree to the <a href="#" style={{ color: 'var(--primary-color)' }}>Terms of Service</a> and <a href="#" style={{ color: 'var(--primary-color)' }}>Privacy Policy</a>
                    </label>
                  </div>

                  <button type="submit" className="btn btn-auth w-100 fw-bold py-2 mb-3" disabled={loading}>
                    {loading ? 'Creating Account…' : 'Create Account'} <i className="bi bi-arrow-right ms-1"></i>
                  </button>

                  <div className="text-center pt-2">
                    <p className="text-muted small mb-0">
                      Already have an account?{' '}
                      <Link to="/login" className="fw-bold text-decoration-none" style={{ color: 'var(--primary-color)' }}>
                        Sign In
                      </Link>
                    </p>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
