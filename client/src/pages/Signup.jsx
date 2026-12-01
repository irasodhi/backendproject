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
