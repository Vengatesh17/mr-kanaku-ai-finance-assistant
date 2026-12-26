import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  Check,
  X,
  AlertCircle,
  Clock,
  ShieldCheck,
  KeyRound
} from 'lucide-react';
import { authService } from '../services/authService';

const getLockStorageKey = (email) =>
  `mr_kanaku_login_lock_${String(email || '').trim().toLowerCase()}`;

const formatCountdown = (seconds) => {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
};

const formatLockMessage = (seconds) => {
  const safe = Math.max(1, Math.ceil(seconds));
  if (safe < 60) {
    return `Too many failed attempts. Try again in ${safe} second${safe === 1 ? '' : 's'}.`;
  }
  const mins = Math.ceil(safe / 60);
  return `Too many failed attempts. Try again in ${mins} minute${mins === 1 ? '' : 's'}.`;
};

export default function Login({ onLogin }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lockUntilMs, setLockUntilMs] = useState(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStep, setResetStep] = useState('request'); // 'request' | 'confirm' | 'done'
  const [resetMessage, setResetMessage] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  // Optional 2FA login challenge state (shown ONLY if user enabled 2FA)
  const [twoFactorChallengeToken, setTwoFactorChallengeToken] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);

  const isLocked = remainingSeconds > 0;

  const clearLockDisplay = useCallback((targetEmail) => {
    setLockUntilMs(null);
    setRemainingSeconds(0);
    if (targetEmail) {
      try {
        localStorage.removeItem(getLockStorageKey(targetEmail));
      } catch {
        // Ignore storage errors
      }
    }
  }, []);

  // Restore display-only countdown for the typed email after refresh
  useEffect(() => {
    const normalized = email.trim().toLowerCase();
    if (!normalized) {
      setLockUntilMs(null);
      setRemainingSeconds(0);
      return;
    }
    try {
      const saved = Number(localStorage.getItem(getLockStorageKey(normalized)) || '0');
      const now = Date.now();
      if (Number.isFinite(saved) && saved > now) {
        setLockUntilMs(saved);
        setRemainingSeconds(Math.ceil((saved - now) / 1000));
      } else {
        localStorage.removeItem(getLockStorageKey(normalized));
        setLockUntilMs(null);
        setRemainingSeconds(0);
      }
    } catch {
      // Ignore storage errors
    }
  }, [email]);

  // Live 1-second countdown timer; auto-enables login button when expired
  useEffect(() => {
    if (!lockUntilMs) return;

    const tick = () => {
      const diffSec = Math.ceil((lockUntilMs - Date.now()) / 1000);
      if (diffSec <= 0) {
        clearLockDisplay(email);
        setError('');
      } else {
        setRemainingSeconds(diffSec);
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [lockUntilMs, email, clearLockDisplay]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLocked || loading) return;

    setError('');
    setLoading(true);
    try {
      const result = await authService.login({ email, password });
      clearLockDisplay(email);
      if (result.requiresTwoFactor && result.challengeToken) {
        setTwoFactorChallengeToken(result.challengeToken);
        setTwoFactorCode('');
        setUseRecoveryCode(false);
        return;
      }
      onLogin(result.user.email, result.user.name, result.token, result.user.id);
      navigate('/dashboard');
    } catch (err) {
      if (err?.status === 423 || err?.status === 429) {
        const parsedUntil = err.lockUntil
          ? new Date(err.lockUntil).getTime()
          : Date.now() + Math.max(1, err.remainingSeconds || err.retryAfterSeconds || 60) * 1000;
        const secs = Math.max(1, Math.ceil((parsedUntil - Date.now()) / 1000));

        setLockUntilMs(parsedUntil);
        setRemainingSeconds(secs);
        setError(err.message || formatLockMessage(secs));

        try {
          if (email.trim()) {
            localStorage.setItem(getLockStorageKey(email), String(parsedUntil));
          }
        } catch {
          // Ignore storage errors
        }
      } else {
        setError(err.message || 'Invalid email or password.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleTwoFactorSubmit = async (e) => {
    e.preventDefault();
    if (loading || !twoFactorCode.trim()) return;
    setError('');
    setLoading(true);
    try {
      const result = await authService.verify2FALogin({
        challengeToken: twoFactorChallengeToken,
        code: useRecoveryCode ? undefined : twoFactorCode.trim(),
        recoveryCode: useRecoveryCode ? twoFactorCode.trim() : undefined
      });
      setTwoFactorChallengeToken('');
      setTwoFactorCode('');
      onLogin(result.user.email, result.user.name, result.token, result.user.id);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleSocialLogin = (provider) => {
    setError(`${provider} login is not configured yet. Please sign in with your email and password.`);
  };

  const handleResetRequestSubmit = async (e) => {
    e.preventDefault();
    setResetError('');
    setResetBusy(true);
    try {
      const res = await authService.forgotPassword(resetEmail.trim());
      setResetMessage(res.message || 'If an account exists for that email, recovery instructions have been prepared.');
      if (res.devResetToken) {
        setResetToken(res.devResetToken);
      }
      setResetStep('confirm');
    } catch (err) {
      setResetError(err.message || 'Failed to request password recovery.');
    } finally {
      setResetBusy(false);
    }
  };

  const handleResetConfirmSubmit = async (e) => {
    e.preventDefault();
    setResetError('');
    setResetBusy(true);
    try {
      const res = await authService.resetPassword({
        token: resetToken.trim(),
        newPassword: resetNewPassword
      });
      setResetMessage(res.message || 'Password reset successfully. Please sign in.');
      setResetStep('done');
    } catch (err) {
      setResetError(err.message || 'Failed to reset password.');
    } finally {
      setResetBusy(false);
    }
  };

  const closeForgotModal = () => {
    setForgotModalOpen(false);
    setResetStep('request');
    setResetMessage('');
    setResetError('');
    setResetToken('');
    setResetNewPassword('');
    setResetEmail('');
  };

  return (
    <div style={{
      minHeight: '100vh',
      width: '100%',
      backgroundColor: 'transparent',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      alignItems: 'center',
      padding: '24px 16px',
      position: 'relative',
      boxSizing: 'border-box',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    }}>
      {/* Top Brand Logo */}
      <div style={{ textAlign: 'center', marginBottom: '22px' }}>
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '7px',
          fontSize: '1.85rem',
          letterSpacing: '-0.02em',
          cursor: 'pointer'
        }}
        onClick={() => navigate('/')}
        >
          <span style={{
            background: 'linear-gradient(135deg, #F5C065 0%, #D8982D 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            fontWeight: 900,
            fontStyle: 'italic'
          }}>MR</span>
          <span style={{ color: 'var(--text-primary)', fontWeight: 800 }}>Kanaku</span>
        </div>
      </div>

      {/* Luxury Black-and-Gold Glassmorphism Card */}
      <div style={{
        width: '100%',
        maxWidth: '400px',
        backgroundColor: 'var(--bg-card-subtle)',
        backdropFilter: 'blur(28px) saturate(180%)',
        WebkitBackdropFilter: 'blur(28px) saturate(180%)',
        border: '1px solid var(--border-color)',
        borderTop: '1px solid rgba(223, 167, 82, 0.28)',
        borderRadius: '32px',
        padding: '32px 28px 36px',
        position: 'relative',
        boxShadow: 'var(--shadow-card)',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column'
      }}>
        
        {/* Top Circular Back Button */}
        <button 
          type="button" 
          onClick={() => navigate('/')}
          aria-label="Go back"
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '50%',
            backgroundColor: 'var(--bg-muted)',
            border: '1px solid rgba(223, 167, 82, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--gold-text)',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            marginBottom: '20px',
            padding: 0
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.backgroundColor = 'rgba(223, 167, 82, 0.12)';
            e.currentTarget.style.borderColor = '#DFA752';
            e.currentTarget.style.transform = 'translateX(-2px)';
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.backgroundColor = 'var(--border-color)';
            e.currentTarget.style.borderColor = 'rgba(223, 167, 82, 0.35)';
            e.currentTarget.style.transform = 'translateX(0)';
          }}
        >
          <ArrowLeft size={18} strokeWidth={2.4} />
        </button>

        {/* Heading */}
        <div style={{ textAlign: 'left', marginBottom: '24px' }}>
          <h1 style={{
            fontSize: '26px',
            fontWeight: 800,
            lineHeight: 1.2,
            letterSpacing: '-0.02em',
            margin: 0
          }}>
            <span style={{ color: 'var(--text-primary)' }}>Welcome </span>
            <span style={{
              background: 'linear-gradient(135deg, #F5C065 0%, #D8982D 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}>Back</span>
          </h1>
        </div>

        {/* Lockout / Error Alert Box */}
        {(isLocked || error) && (
          <div style={{
            padding: '11px 14px',
            borderRadius: '12px',
            background: isLocked ? 'rgba(245, 158, 11, 0.14)' : 'rgba(239, 68, 68, 0.12)',
            border: isLocked ? '1px solid rgba(245, 158, 11, 0.4)' : '1px solid rgba(239, 68, 68, 0.3)',
            color: isLocked ? '#FCD34D' : '#F87171',
            fontSize: '0.84rem',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '9px',
            marginBottom: '16px',
            lineHeight: 1.45
          }}>
            {isLocked ? (
              <Clock size={17} style={{ flexShrink: 0, marginTop: '2px' }} />
            ) : (
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', textAlign: 'left' }}>
              <span>{isLocked ? formatLockMessage(remainingSeconds) : error}</span>
              {isLocked && (
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#FDE68A', fontVariantNumeric: 'tabular-nums' }}>
                  Retry available in {formatCountdown(remainingSeconds)}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Login Form or Optional 2FA Challenge */}
        {twoFactorChallengeToken ? (
          <form onSubmit={handleTwoFactorSubmit}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '12px 14px',
              borderRadius: '12px',
              background: 'var(--gold-soft)',
              border: '1px solid var(--gold-border)',
              color: 'var(--text-primary)',
              fontSize: '0.84rem',
              marginBottom: '18px'
            }}>
              <ShieldCheck size={18} color="var(--gold-text)" style={{ flexShrink: 0 }} />
              <span>
                {useRecoveryCode
                  ? 'Enter one of your single-use recovery codes.'
                  : 'Enter the 6-digit code from your authenticator app.'}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px', textAlign: 'left' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }} htmlFor="login-2fa-code">
                {useRecoveryCode ? 'Recovery Code' : '6-Digit Verification Code'}
              </label>
              <div style={{
                width: '100%',
                height: '52px',
                backgroundColor: 'var(--bg-card-subtle)',
                border: '1px solid var(--border-color)',
                borderRadius: '14px',
                display: 'flex',
                alignItems: 'center',
                padding: '0 16px',
                gap: '12px',
                boxSizing: 'border-box'
              }}>
                <KeyRound size={18} color="#7E7E88" style={{ flexShrink: 0 }} />
                <input
                  id="login-2fa-code"
                  type="text"
                  inputMode={useRecoveryCode ? 'text' : 'numeric'}
                  maxLength={useRecoveryCode ? 20 : 6}
                  placeholder={useRecoveryCode ? 'XXXX-XXXX' : '123456'}
                  value={twoFactorCode}
                  onChange={(e) =>
                    setTwoFactorCode(
                      useRecoveryCode
                        ? e.target.value
                        : e.target.value.replace(/\D/g, '').slice(0, 6)
                    )
                  }
                  required
                  autoFocus
                  style={{
                    flex: 1,
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: 'var(--text-primary)',
                    fontSize: '1rem',
                    letterSpacing: useRecoveryCode ? '0.06em' : '0.2em',
                    fontFamily: 'inherit',
                    padding: 0
                  }}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !twoFactorCode.trim()}
              style={{
                width: '100%',
                height: '52px',
                background: 'linear-gradient(135deg, #F0BA54 0%, #D8982D 100%)',
                color: '#0F0F12',
                border: 'none',
                borderRadius: '14px',
                fontSize: '0.96rem',
                fontWeight: 700,
                cursor: loading ? 'not-allowed' : 'pointer',
                marginBottom: '12px'
              }}
            >
              {loading ? 'Verifying...' : 'Verify & Sign In'}
            </button>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
              <button
                type="button"
                onClick={() => {
                  setUseRecoveryCode((v) => !v);
                  setTwoFactorCode('');
                  setError('');
                }}
                style={{ background: 'transparent', border: 'none', color: 'var(--gold-text)', cursor: 'pointer', fontWeight: 600, padding: 0 }}
              >
                {useRecoveryCode ? 'Use authenticator code' : 'Use recovery code'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTwoFactorChallengeToken('');
                  setTwoFactorCode('');
                  setError('');
                }}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: 0 }}
              >
                Back to login
              </button>
            </div>
          </form>
        ) : (
        <form onSubmit={handleSubmit}>
          {/* Email Field */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '18px', textAlign: 'left' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }} htmlFor="login-email">
              Email
            </label>
            <div style={{
              width: '100%',
              height: '52px',
              backgroundColor: 'var(--bg-card-subtle)',
              border: '1px solid var(--border-color)',
              borderRadius: '14px',
              display: 'flex',
              alignItems: 'center',
              padding: '0 16px',
              gap: '12px',
              boxSizing: 'border-box',
              transition: 'border-color 0.2s ease, box-shadow 0.2s ease'
            }}
            onFocusCapture={(e) => {
              e.currentTarget.style.borderColor = '#E5A93C';
              e.currentTarget.style.boxShadow = '0 0 14px rgba(229, 169, 60, 0.22)';
            }}
            onBlurCapture={(e) => {
              e.currentTarget.style.borderColor = 'var(--border-color)';
              e.currentTarget.style.boxShadow = 'none';
            }}>
              <Mail size={18} color="#7E7E88" style={{ flexShrink: 0 }} />
              <input 
                id="login-email"
                type="email" 
                placeholder="Enter your email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: 'var(--text-primary)',
                  fontSize: '0.92rem',
                  fontFamily: 'inherit',
                  padding: 0
                }}
              />
            </div>
          </div>

          {/* Password Field */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '18px', textAlign: 'left' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }} htmlFor="login-password">
              Password
            </label>
            <div style={{
              width: '100%',
              height: '52px',
              backgroundColor: 'var(--bg-card-subtle)',
              border: '1px solid var(--border-color)',
              borderRadius: '14px',
              display: 'flex',
              alignItems: 'center',
              padding: '0 16px',
              gap: '12px',
              boxSizing: 'border-box',
              transition: 'border-color 0.2s ease, box-shadow 0.2s ease'
            }}
            onFocusCapture={(e) => {
              e.currentTarget.style.borderColor = '#E5A93C';
              e.currentTarget.style.boxShadow = '0 0 14px rgba(229, 169, 60, 0.22)';
            }}
            onBlurCapture={(e) => {
              e.currentTarget.style.borderColor = 'var(--border-color)';
              e.currentTarget.style.boxShadow = 'none';
            }}>
              <Lock size={18} color="#7E7E88" style={{ flexShrink: 0 }} />
              <input 
                id="login-password"
                type={showPassword ? 'text' : 'password'} 
                placeholder="••••••••" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: 'var(--text-primary)',
                  fontSize: '0.92rem',
                  fontFamily: 'inherit',
                  padding: 0
                }}
              />
              <button 
                type="button" 
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '4px',
                  transition: 'color 0.2s ease'
                }}
                onMouseOver={(e) => e.currentTarget.style.color = 'var(--text-primary)'}
                onMouseOut={(e) => e.currentTarget.style.color = '#7E7E88'}
              >
                {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
              </button>
            </div>
          </div>

          {/* Remember Me & Forgot Password Row */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '24px'
          }}>
            <label 
              onClick={() => setRememberMe(!rememberMe)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                userSelect: 'none',
                fontSize: '0.86rem',
                color: 'var(--text-secondary)'
              }}
            >
              <span style={{
                width: '18px',
                height: '18px',
                borderRadius: '5px',
                border: rememberMe ? '1.5px solid #DFA752' : '1.5px solid var(--border-color)',
                backgroundColor: rememberMe ? '#DFA752' : 'rgba(22, 22, 27, 0.8)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s ease'
              }}>
                {rememberMe && <Check size={12} color="#0B0B0F" strokeWidth={3.5} />}
              </span>
              <span>Remember me</span>
            </label>

            <button 
              type="button"
              onClick={() => setForgotModalOpen(true)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--gold-text)',
                fontSize: '0.86rem',
                fontWeight: 600,
                cursor: 'pointer',
                padding: 0,
                transition: 'color 0.2s ease'
              }}
              onMouseOver={(e) => e.currentTarget.style.color = '#F5C065'}
              onMouseOut={(e) => e.currentTarget.style.color = '#DFA752'}
            >
              Forgot Password?
            </button>
          </div>

          {/* Main Log In Button */}
          <button 
            type="submit" 
            disabled={loading || isLocked}
            style={{
              width: '100%',
              height: '52px',
              background: isLocked
                ? 'var(--border-color)'
                : 'linear-gradient(135deg, #F0BA54 0%, #D8982D 100%)',
              color: isLocked ? '#9CA3AF' : '#0F0F12',
              border: isLocked ? '1px solid var(--border-color)' : 'none',
              borderRadius: '14px',
              fontSize: '0.98rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              cursor: (loading || isLocked) ? 'not-allowed' : 'pointer',
              boxShadow: isLocked ? 'none' : '0 4px 20px rgba(223, 167, 82, 0.35)',
              transition: 'all 0.2s ease',
              opacity: (loading || isLocked) ? 0.85 : 1,
              fontVariantNumeric: 'tabular-nums'
            }}
            onMouseOver={(e) => {
              if (!loading && !isLocked) {
                e.currentTarget.style.filter = 'brightness(1.08)';
                e.currentTarget.style.transform = 'translateY(-1px)';
                e.currentTarget.style.boxShadow = '0 6px 24px rgba(223, 167, 82, 0.45)';
              }
            }}
            onMouseOut={(e) => {
              if (!loading && !isLocked) {
                e.currentTarget.style.filter = 'none';
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4px 20px rgba(223, 167, 82, 0.35)';
              }
            }}
          >
            {loading ? 'Logging in...' : isLocked ? (
              <>
                <Lock size={16} />
                <span>Locked ({formatCountdown(remainingSeconds)})</span>
              </>
            ) : (
              <>
                <span>Log in</span>
                <span style={{ fontSize: '1.1rem', fontWeight: 600 }}>→</span>
              </>
            )}
          </button>
        </form>
        )}

        {/* Social Login Divider */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          textAlign: 'center',
          color: 'var(--text-muted)',
          fontSize: '0.82rem',
          margin: '22px 0'
        }}>
          <div style={{ flex: 1, borderBottom: '1px solid var(--border-color)', marginRight: '14px' }} />
          <span>or</span>
          <div style={{ flex: 1, borderBottom: '1px solid var(--border-color)', marginLeft: '14px' }} />
        </div>

        {/* Social Login Buttons: Google & Apple */}
        <div style={{ display: 'flex', gap: '12px', marginBottom: '24px' }}>
          {/* Google Button */}
          <button 
            type="button" 
            onClick={() => handleSocialLogin('Google')}
            aria-label="Continue with Google"
            style={{
              flex: 1,
              height: '48px',
              backgroundColor: 'var(--bg-card-subtle)',
              border: '1px solid var(--border-color)',
              borderRadius: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.borderColor = 'rgba(223, 167, 82, 0.35)';
              e.currentTarget.style.backgroundColor = 'rgba(30, 30, 36, 0.85)';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.borderColor = 'var(--border-color)';
              e.currentTarget.style.backgroundColor = 'rgba(22, 22, 27, 0.72)';
            }}
          >
            <svg width="19" height="19" viewBox="0 0 24 24">
              <path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.9C6.2 7.4 8.9 5 12 5z" />
              <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.6h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.9z" />
              <path fill="#FBBC05" d="M5.3 14.7c-.2-.7-.4-1.4-.4-2.2s.2-1.5.4-2.2L1.6 7.4C.6 9.4 0 11.6 0 14s.6 4.6 1.6 6.6l3.7-2.9z" />
              <path fill="#34A853" d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.4-6.7-5.3L1.6 15.9C3.5 19.7 7.4 23 12 23z" />
            </svg>
          </button>

          {/* Apple Button */}
          <button 
            type="button" 
            onClick={() => handleSocialLogin('Apple')}
            aria-label="Continue with Apple"
            style={{
              flex: 1,
              height: '48px',
              backgroundColor: 'var(--bg-card-subtle)',
              border: '1px solid var(--border-color)',
              borderRadius: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.borderColor = 'rgba(223, 167, 82, 0.35)';
              e.currentTarget.style.backgroundColor = 'rgba(30, 30, 36, 0.85)';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.borderColor = 'var(--border-color)';
              e.currentTarget.style.backgroundColor = 'rgba(22, 22, 27, 0.72)';
            }}
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="#FFFFFF">
              <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.63-.77 1.06-1.85.94-2.93-.91.04-2.02.61-2.67 1.38-.57.66-.99 1.74-.86 2.8 1.02.08 2.04-.54 2.59-1.25z"/>
            </svg>
          </button>
        </div>

        {/* Bottom Switch Link */}
        <div style={{ textAlign: 'center' }}>
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
            Don't have an account?{' '}
            <Link 
              to="/register" 
              style={{ 
                color: 'var(--gold-text)', 
                fontWeight: 600, 
                textDecoration: 'none',
                transition: 'color 0.2s ease'
              }}
              onMouseOver={(e) => e.currentTarget.style.color = '#F5C065'}
              onMouseOut={(e) => e.currentTarget.style.color = '#DFA752'}
            >
              Sign up
            </Link>
          </p>
        </div>

      </div>

      {/* Forgot Password Modal */}
      {forgotModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.82)',
          backdropFilter: 'blur(10px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '16px',
          zIndex: 1000
        }}>
          <div style={{
            width: '100%',
            maxWidth: '400px',
            backgroundColor: 'var(--bg-modal)',
            border: '1px solid var(--gold-border)',
            borderRadius: '20px',
            padding: '28px 24px',
            position: 'relative',
            boxShadow: 'var(--shadow-card)',
            boxSizing: 'border-box',
            textAlign: 'left'
          }}>
            <button
              type="button"
              onClick={closeForgotModal}
              aria-label="Close modal"
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                background: 'transparent',
                border: 'none',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                padding: '4px'
              }}
            >
              <X size={20} />
            </button>

            <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 8px 0' }}>
              Reset Password
            </h3>

            {resetStep === 'request' && (
              <form onSubmit={handleResetRequestSubmit}>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '0 0 18px 0', lineHeight: 1.45 }}>
                  Enter your account email to initiate a secure, single-use password recovery.
                </p>
                {resetError && <div className="security-inline-error" style={{ marginBottom: '12px' }}>{resetError}</div>}
                <div style={{
                  width: '100%',
                  height: '46px',
                  backgroundColor: 'var(--bg-input)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0 14px',
                  gap: '10px',
                  marginBottom: '16px',
                  boxSizing: 'border-box'
                }}>
                  <Mail size={16} color="#7E7E88" />
                  <input
                    type="email"
                    placeholder="Enter your email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    required
                    style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)', fontSize: '0.9rem' }}
                  />
                </div>
                <button type="submit" disabled={resetBusy} className="security-btn-primary" style={{ width: '100%', height: '44px' }}>
                  {resetBusy ? 'Preparing...' : 'Continue'}
                </button>
              </form>
            )}

            {resetStep === 'confirm' && (
              <form onSubmit={handleResetConfirmSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="security-info-callout">{resetMessage}</div>
                {resetError && <div className="security-inline-error">{resetError}</div>}
                <label className="security-field">
                  <span>Recovery Token</span>
                  <input
                    type="text"
                    placeholder="Paste single-use reset token"
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    required
                  />
                </label>
                <label className="security-field">
                  <span>New Password</span>
                  <input
                    type="password"
                    minLength={6}
                    placeholder="At least 6 characters"
                    value={resetNewPassword}
                    onChange={(e) => setResetNewPassword(e.target.value)}
                    required
                  />
                </label>
                <button type="submit" disabled={resetBusy} className="security-btn-primary" style={{ width: '100%', height: '44px' }}>
                  {resetBusy ? 'Resetting...' : 'Reset Password'}
                </button>
              </form>
            )}

            {resetStep === 'done' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div className="security-inline-success">{resetMessage}</div>
                <button type="button" onClick={closeForgotModal} className="security-btn-primary" style={{ width: '100%', height: '44px' }}>
                  Back to Login
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
