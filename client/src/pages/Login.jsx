import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login, user, accounts, switchAccount } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const searchParams = new URLSearchParams(location.search);
  const returnUrl = searchParams.get('returnUrl') || '/dashboard';
  const isAddingAccount = searchParams.get('addAccount') === 'true';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please provide your campus email and password.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const res = await login(email.trim(), password);
      if (res && res.success) {
        const isAdmin = (res.user?.role || '').toLowerCase() === 'admin';
        navigate(isAdmin ? '/admin' : returnUrl);
      } else {
        setError(res?.message || 'Invalid email or password.');
      }
    } catch (err) {
      setError(err.message || 'Unable to connect to authentication server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-body" style={{ minHeight: '85vh', display: 'flex', flexDirection: 'column' }}>
      <div className="container py-5 my-auto">
        <div className="row justify-content-center align-items-center">
          <div className="col-lg-6 col-md-9">
            <div className="card auth-card shadow-lg border-0 overflow-hidden fade-in-up">
              <div className="auth-header text-center text-white p-4">
                <div className="auth-avatar-icon mx-auto mb-3">
                  <i className="bi bi-person-lock fs-2"></i>
                </div>
                <h3 className="fw-bold mb-1">
                  {isAddingAccount ? 'Add Another Account' : 'Welcome to CampusFind'}
                </h3>
                <p className="mb-0 opacity-75 small">
                  {isAddingAccount
                    ? `Currently signed in as ${user?.useremail || 'a user'}. Sign in to add another session.`
                    : 'Sign in with your registered campus credentials'}
                </p>
              </div>

              <div className="card-body p-4 p-md-5">
                {accounts && accounts.length > 0 && isAddingAccount && (
                  <div className="mb-3 p-2 px-3 rounded-3 d-flex align-items-center justify-content-between" style={{ background: 'rgba(0,230,118,0.08)', border: '1px solid rgba(0,230,118,0.25)' }}>
                    <span className="small text-dark">
                      <i className="bi bi-people-fill text-success me-2"></i>
                      {accounts.length} account{accounts.length > 1 ? 's' : ''} active
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-success rounded-pill px-3"
                      onClick={() => navigate(user?.role === 'admin' ? '/admin' : '/dashboard')}
                    >
                      Back
                    </button>
                  </div>
                )}
                {error && (
                  <div className="alert alert-danger py-2 mb-3 small">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} noValidate>
                  <div className="mb-3">
                    <label className="form-label fw-semibold text-dark small mb-1">Email Address</label>
                    <div className="input-group">
                      <span className="input-group-text border-end-0 text-muted" style={{ background: 'var(--bg-elevated)' }}>
                        <i className="bi bi-envelope"></i>
                      </span>
                      <input
                        type="email"
                        className="form-control border-start-0 ps-0"
                        placeholder="Enter your email address"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>

                  </div>

                  <div className="mb-3">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <label className="form-label fw-semibold text-dark small mb-0">Password</label>
                    </div>
                    <div className="input-group">
                      <span className="input-group-text border-end-0 text-muted" style={{ background: 'var(--bg-elevated)' }}>
                        <i className="bi bi-lock"></i>
                      </span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className="form-control border-start-0 border-end-0 ps-0"
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className="input-group-text border-start-0 text-muted"
                        style={{ background: 'var(--bg-elevated)' }}
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label="Toggle password visibility"
                      >
                        <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                      </button>
                    </div>
                  </div>

                  <div className="d-flex align-items-center justify-content-between mb-4">
                    <div className="form-check">
                      <input className="form-check-input" type="checkbox" id="rememberMe" defaultChecked />
                      <label className="form-check-label small text-muted" htmlFor="rememberMe">
                        Remember me on this browser
                      </label>
                    </div>
                  </div>

                  <button type="submit" className="btn btn-auth w-100 fw-bold py-2 mb-3" disabled={loading}>
                    {loading ? 'Signing in…' : 'Sign In'} <i className="bi bi-arrow-right ms-1"></i>
                  </button>

                  <div className="text-center pt-2">
                    <p className="text-muted small mb-0">
                      Don't have an account?{' '}
                      <Link to="/signup" className="fw-bold text-decoration-none" style={{ color: 'var(--primary-color)' }}>
                        Create an account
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
