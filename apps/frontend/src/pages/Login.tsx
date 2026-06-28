import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../store/index.js';
import { login, clearError } from '../store/authSlice.js';
import { KeyRound, Mail, Loader2, AlertCircle } from 'lucide-react';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const { isAuthenticated, loading, error } = useAppSelector((state) => state.auth);
  const sessionExpired = searchParams.get('expired') === 'true';

  useEffect(() => {
    dispatch(clearError());
  }, [dispatch]);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/');
    }
  }, [isAuthenticated, navigate]);

  const validate = () => {
    let isValid = true;
    if (!email) {
      setEmailError('Email is required');
      isValid = false;
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      setEmailError('Please enter a valid email address');
      isValid = false;
    } else {
      setEmailError('');
    }

    if (!password) {
      setPasswordError('Password is required');
      isValid = false;
    } else if (password.length < 6) {
      setPasswordError('Password must be at least 6 characters long');
      isValid = false;
    } else {
      setPasswordError('');
    }

    return isValid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    dispatch(login({ email, passwordPlain: password }));
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1 className="auth-logo">PayFlow</h1>
        <p className="auth-subtitle">Expense Approval System</p>

        {sessionExpired && (
          <div className="toast toast-error" style={{ position: 'relative', bottom: '0', right: '0', minWidth: '100%', marginBottom: '20px' }}>
            <AlertCircle className="toast-icon" size={20} />
            <span className="toast-message">Your session has expired. Please log in again.</span>
          </div>
        )}

        {error && (
          <div className="toast toast-error" style={{ position: 'relative', bottom: '0', right: '0', minWidth: '100%', marginBottom: '20px' }}>
            <AlertCircle className="toast-icon" size={20} />
            <span className="toast-message">{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="email">
              Email Address
            </label>
            <div style={{ position: 'relative' }}>
              <Mail style={{ position: 'absolute', left: '14px', top: '14px', color: 'var(--text-muted)' }} size={18} />
              <input
                id="email"
                type="email"
                className="form-input"
                style={{ paddingLeft: '44px' }}
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
              />
            </div>
            {emailError && <p className="form-error-msg">{emailError}</p>}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="password">
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <KeyRound style={{ position: 'absolute', left: '14px', top: '14px', color: 'var(--text-muted)' }} size={18} />
              <input
                id="password"
                type="password"
                className="form-input"
                style={{ paddingLeft: '44px' }}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
              />
            </div>
            {passwordError && <p className="form-error-msg">{passwordError}</p>}
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-block"
            style={{ marginTop: '30px' }}
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 className="spinner" style={{ animation: 'loadingSkeleton 1s infinite linear' }} size={18} />
                Signing in...
              </>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        <div style={{ marginTop: '24px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          <p>Demo Credentials:</p>
          <p style={{ marginTop: '4px' }}>Employee: employee@acme.com | password123</p>
          <p>Manager: manager@acme.com | password123</p>
          <p>Finance: finance@acme.com | password123</p>
        </div>
      </div>
    </div>
  );
}
