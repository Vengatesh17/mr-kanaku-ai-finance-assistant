import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  User, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  AlertCircle
} from 'lucide-react';
import { authService } from '../services/authService';

export default function Register({ onLogin }) {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim()) {
      setError('Please enter your full name');
      return;
    }

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const result = await authService.register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        confirmPassword
      });
      onLogin(result.user.email, result.user.name, result.token, result.user.id);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Failed to create account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSocialRegister = (provider) => {
    setError(`${provider} sign-up is not configured yet. Please register with your email and password.`);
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
      <div style={{ textAlign: 'center', marginBottom: '20px' }}>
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
        padding: '30px 28px 34px',
        position: 'relative',
        boxShadow: 'var(--shadow-card)',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column'
      }}>
        
        {/* Top Circular Back Button */}
        <button 
          type="button" 
          onClick={() => navigate('/login')}
          aria-label="Back to login"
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
            marginBottom: '18px',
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
        <div style={{ textAlign: 'left', marginBottom: '22px' }}>
          <h1 style={{
            fontSize: '26px',
            fontWeight: 800,
            lineHeight: 1.2,
            letterSpacing: '-0.02em',
            margin: 0
          }}>
            <span style={{ color: 'var(--text-primary)' }}>Create </span>
            <span style={{
              background: 'linear-gradient(135deg, #F5C065 0%, #D8982D 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}>Account</span>
          </h1>
        </div>

        {/* Error Alert Box */}
        {error && (
          <div style={{
            padding: '10px 14px',
            borderRadius: '12px',
            background: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: 'var(--expense)',
            fontSize: '0.84rem',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '16px'
          }}>
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {/* Registration Form */}
        <form onSubmit={handleSubmit} noValidate>
          {/* Full Name */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', marginBottom: '15px', textAlign: 'left' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }} htmlFor="reg-name">
              Full Name
            </label>
            <div style={{
              width: '100%',
              height: '50px',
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
              <User size={18} color="#7E7E88" style={{ flexShrink: 0 }} />
              <input 
                id="reg-name"
                type="text" 
                placeholder="Enter your full name" 
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                autoComplete="name"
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

          {/* Email Address */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', marginBottom: '15px', textAlign: 'left' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }} htmlFor="reg-email">
              Email
            </label>
            <div style={{
              width: '100%',
              height: '50px',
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
                id="reg-email"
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

          {/* Password */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', marginBottom: '15px', textAlign: 'left' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }} htmlFor="reg-password">
              Password
            </label>
            <div style={{
              width: '100%',
              height: '50px',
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
                id="reg-password"
                type={showPassword ? 'text' : 'password'} 
                placeholder="Enter your password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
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

          {/* Confirm Password */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', marginBottom: '22px', textAlign: 'left' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }} htmlFor="reg-confirm-password">
              Confirm Password
            </label>
            <div style={{
              width: '100%',
              height: '50px',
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
                id="reg-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'} 
                placeholder="Confirm your password" 
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                autoComplete="new-password"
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
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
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
                {showConfirmPassword ? <Eye size={18} /> : <EyeOff size={18} />}
              </button>
            </div>
          </div>

          {/* Primary Submit Button */}
          <button 
            type="submit" 
            disabled={loading}
            style={{
              width: '100%',
              height: '52px',
              background: 'linear-gradient(135deg, #F0BA54 0%, #D8982D 100%)',
              color: 'var(--gold-btn-text)',
              border: 'none',
              borderRadius: '14px',
              fontSize: '0.98rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              cursor: loading ? 'not-allowed' : 'pointer',
              boxShadow: '0 4px 20px rgba(223, 167, 82, 0.35)',
              transition: 'all 0.2s ease',
              opacity: loading ? 0.85 : 1
            }}
            onMouseOver={(e) => {
              if (!loading) {
                e.currentTarget.style.filter = 'brightness(1.08)';
                e.currentTarget.style.transform = 'translateY(-1px)';
                e.currentTarget.style.boxShadow = '0 6px 24px rgba(223, 167, 82, 0.45)';
              }
            }}
            onMouseOut={(e) => {
              if (!loading) {
                e.currentTarget.style.filter = 'none';
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4px 20px rgba(223, 167, 82, 0.35)';
              }
            }}
          >
            {loading ? 'Creating Account...' : (
              <>
                <span>Create Account</span>
                <span style={{ fontSize: '1.1rem', fontWeight: 600 }}>→</span>
              </>
            )}
          </button>
        </form>

        {/* Social Registration Divider */}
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

        {/* Social Buttons: Google & Apple */}
        <div style={{ display: 'flex', gap: '12px', marginBottom: '24px' }}>
          {/* Google */}
          <button 
            type="button" 
            onClick={() => handleSocialRegister('Google')}
            aria-label="Register with Google"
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

          {/* Apple */}
          <button 
            type="button" 
            onClick={() => handleSocialRegister('Apple')}
            aria-label="Register with Apple"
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
            Already have an account?{' '}
            <Link 
              to="/login" 
              style={{ 
                color: 'var(--gold-text)', 
                fontWeight: 600, 
                textDecoration: 'none',
                transition: 'color 0.2s ease'
              }}
              onMouseOver={(e) => e.currentTarget.style.color = '#F5C065'}
              onMouseOut={(e) => e.currentTarget.style.color = '#DFA752'}
            >
              Log in
            </Link>
          </p>
        </div>

      </div>
    </div>
  );
}
