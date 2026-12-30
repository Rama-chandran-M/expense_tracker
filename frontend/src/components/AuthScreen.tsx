import { useState, type FormEvent } from 'react';
import { AtSign, Eye, EyeOff, Lock, Moon, Sun, User, Wallet } from 'lucide-react';
import { api, setAuthToken } from '../api/client';
import type { AuthUser } from '../types/expense';
import type { ThemeMode } from '../utils/theme';

interface AuthScreenProps {
  initialMessage?: string | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

export function AuthScreen({
  initialMessage,
  theme,
  onToggleTheme,
  onAuthenticated,
}: AuthScreenProps) {
  const isDark = theme === 'dark';
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialMessage ?? null);

  const sanitizePin = (value: string) => value.replace(/\D/g, '').slice(0, 4);

  function switchMode(nextMode: 'signin' | 'signup') {
    setMode(nextMode);
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      setError('Enter your username.');
      return;
    }

    if (mode === 'signup') {
      if (!name.trim()) {
        setError('Enter your name.');
        return;
      }
      if (trimmedUsername.length < 3) {
        setError('Username must be at least 3 characters.');
        return;
      }
      if (!/^[a-zA-Z0-9._-]+$/.test(trimmedUsername)) {
        setError('Use letters, numbers, dots, underscores, or hyphens.');
        return;
      }
      if (!/^\d{4}$/.test(pin)) {
        setError('PIN must be 4 digits.');
        return;
      }
      if (pin !== confirmPin) {
        setError('PINs do not match.');
        return;
      }
    } else if (!/^\d{4}$/.test(pin)) {
      setError('Enter your 4-digit PIN.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const response =
        mode === 'signup'
          ? await api.signUp({
              name: name.trim(),
              username: trimmedUsername,
              pin,
            })
          : await api.signIn({
              username: trimmedUsername,
              pin,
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
      <button
        type="button"
        className="icon-btn theme-icon-btn auth-theme-toggle"
        onClick={onToggleTheme}
        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      >
        {isDark ? <Sun size={18} /> : <Moon size={18} />}
      </button>

      <div className="auth-container">
        <div className="auth-brand">
          <div className="brand-icon auth-brand-icon">
            <Wallet size={24} />
          </div>
          <h1>ExpensePulse</h1>
        </div>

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

          <form onSubmit={handleSubmit} className="auth-form">
            {error && <div className="alert-error">{error}</div>}

            {mode === 'signup' && (
              <label className="field">
                <span>Name</span>
                <div className="input-with-icon">
                  <User size={16} />
                  <input
                    type="text"
                    placeholder="Full name"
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
              <span>Username</span>
              <div className="input-with-icon">
                <AtSign size={16} />
                <input
                  type="text"
                  placeholder="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  maxLength={40}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  autoFocus={mode === 'signin'}
                />
              </div>
            </label>

            <label className="field">
              <span>PIN</span>
              <div className="input-with-icon">
                <Lock size={16} />
                <input
                  type={showPin ? 'text' : 'password'}
                  className="pin-input"
                  inputMode="numeric"
                  pattern="[0-9]{4}"
                  placeholder="••••"
                  value={pin}
                  onChange={(e) => setPin(sanitizePin(e.target.value))}
                  minLength={4}
                  maxLength={4}
                  autoComplete={
                    mode === 'signup' ? 'new-password' : 'current-password'
                  }
                  required
                />
                <button
                  type="button"
                  className="pin-toggle"
                  onClick={() => setShowPin((v) => !v)}
                  aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                >
                  {showPin ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>

            {mode === 'signup' && (
              <label className="field">
                <span>Confirm PIN</span>
                <div className="input-with-icon">
                  <Lock size={16} />
                  <input
                    type={showPin ? 'text' : 'password'}
                    className="pin-input"
                    inputMode="numeric"
                    pattern="[0-9]{4}"
                    placeholder="••••"
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(sanitizePin(e.target.value))}
                    minLength={4}
                    maxLength={4}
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
                  ? 'Creating...'
                  : 'Signing in...'
                : mode === 'signup'
                  ? 'Create Account'
                  : 'Sign In'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
