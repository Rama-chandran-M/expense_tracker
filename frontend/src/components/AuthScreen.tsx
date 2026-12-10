import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
  Wallet,
} from 'lucide-react';
import { api, setAuthToken } from '../api/client';
import type { AuthUser } from '../types/expense';

interface AuthScreenProps {
  initialMessage?: string | null;
  onAuthenticated: (user: AuthUser) => void;
}

export function AuthScreen({
  initialMessage,
  onAuthenticated,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialMessage ?? null);

  function switchMode(nextMode: 'signin' | 'signup') {
    setMode(nextMode);
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }

    if (mode === 'signup') {
      if (!name.trim()) {
        setError('Please enter your name.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    } else if (!password) {
      setError('Please enter your password.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const response =
        mode === 'signup'
          ? await api.signUp({
              name: name.trim(),
              email: trimmedEmail,
              password,
            })
          : await api.signIn({
              email: trimmedEmail,
              password,
            });

      setAuthToken(response.accessToken);
      onAuthenticated(response.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-layout">
        <section className="auth-hero">
          <div className="brand">
            <div className="brand-icon">
              <Wallet size={22} />
            </div>
            <div>
              <h1>ExpensePulse</h1>
              <p>Personal Expense Tracker</p>
            </div>
          </div>

          <h2 className="auth-headline">
            Know where every rupee goes, every week, month, and year.
          </h2>
          <p className="auth-copy">
            Sign in or create an account to keep your personal expenses,
            custom categories, and subcategories organized securely in MySQL.
          </p>

          <ul className="auth-features">
            <li>
              <CheckCircle2 size={17} />
              <span>
                Organize spending by categories and subcategories (Bike →
                Petrol, Insurance, Other Expenses)
              </span>
            </li>
            <li>
              <CheckCircle2 size={17} />
              <span>
                Week-wise, month-wise, and year-wise interactive breakdowns
              </span>
            </li>
            <li>
              <CheckCircle2 size={17} />
              <span>
                Private per-account expense ledger with instant search & filters
              </span>
            </li>
          </ul>
        </section>

        <section className="card auth-card">
          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              className={`auth-tab ${mode === 'signin' ? 'is-active' : ''}`}
              onClick={() => switchMode('signin')}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={`auth-tab ${mode === 'signup' ? 'is-active' : ''}`}
              onClick={() => switchMode('signup')}
            >
              Sign Up
            </button>
          </div>

          <div className="auth-card-head">
            <h3>
              {mode === 'signin' ? 'Welcome back' : 'Create your account'}
            </h3>
            <p>
              {mode === 'signin'
                ? 'Sign in with your email and password to view your expenses.'
                : 'Starter categories & subcategories will be ready automatically.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="modal-form">
            {error && <div className="alert-error">{error}</div>}

            {mode === 'signup' && (
              <label className="field">
                <span>Full Name</span>
                <div className="input-with-icon">
                  <User size={16} />
                  <input
                    type="text"
                    placeholder="e.g. Ramachandran"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={100}
                    autoComplete="name"
                    required
                    autoFocus
                  />
                </div>
              </label>
            )}

            <label className="field">
              <span>Email</span>
              <div className="input-with-icon">
                <Mail size={16} />
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={160}
                  autoComplete="email"
                  required
                  autoFocus={mode === 'signin'}
                />
              </div>
            </label>

            <label className="field">
              <span>Password</span>
              <div className="input-with-icon">
                <Lock size={16} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder={
                    mode === 'signup'
                      ? 'At least 6 characters'
                      : 'Enter your password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  maxLength={128}
                  autoComplete={
                    mode === 'signup' ? 'new-password' : 'current-password'
                  }
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>

            {mode === 'signup' && (
              <label className="field">
                <span>Confirm Password</span>
                <div className="input-with-icon">
                  <Lock size={16} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    maxLength={128}
                    autoComplete="new-password"
                    required
                  />
                </div>
              </label>
            )}

            <button
              type="submit"
              className="btn-primary auth-submit"
              disabled={submitting}
            >
              {submitting
                ? mode === 'signup'
                  ? 'Creating account...'
                  : 'Signing in...'
                : mode === 'signup'
                  ? 'Create Account'
                  : 'Sign In'}
            </button>
          </form>

          <p className="auth-switch-hint">
            {mode === 'signin' ? (
              <>
                New to ExpensePulse?{' '}
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => switchMode('signup')}
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => switchMode('signin')}
                >
                  Sign in
                </button>
              </>
            )}
          </p>
        </section>
      </div>
    </div>
  );
}
