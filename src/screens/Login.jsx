import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  Check,
  X
} from 'lucide-react';

export default function Login({ onLogin }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      onLogin(email);
      navigate('/dashboard');
    }, 700);
  };

  const handleSocialLogin = (provider) => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      onLogin(`${provider.toLowerCase()}@mrkanaku.com`);
      navigate('/dashboard');
    }, 700);
  };

  const handleResetSubmit = (e) => {
    e.preventDefault();
    setResetSent(true);
    setTimeout(() => {
      setForgotModalOpen(false);
      setResetSent(false);
      setResetEmail('');
    }, 2000);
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
      fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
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
          <span style={{ color: '#FFFFFF', fontWeight: 800 }}>Kanaku</span>
        </div>
      </div>

      {/* Luxury Black-and-Gold Glassmorphism Card */}
      <div style={{
        width: '100%',
        maxWidth: '400px',
        backgroundColor: 'rgba(14, 14, 18, 0.78)',
        backdropFilter: 'blur(28px) saturate(180%)',
        WebkitBackdropFilter: 'blur(28px) saturate(180%)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderTop: '1px solid rgba(223, 167, 82, 0.28)',
        borderRadius: '32px',
        padding: '32px 28px 36px',
        position: 'relative',
        boxShadow: '0 30px 70px rgba(0, 0, 0, 0.9), 0 0 45px rgba(223, 167, 82, 0.06)',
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
            backgroundColor: 'rgba(255, 255, 255, 0.04)',
            border: '1px solid rgba(223, 167, 82, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#DFA752',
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
            e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.04)';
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
            <span style={{ color: '#FFFFFF' }}>Welcome </span>
            <span style={{
              background: 'linear-gradient(135deg, #F5C065 0%, #D8982D 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}>Back</span>
          </h1>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit}>
          {/* Email Field */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '18px', textAlign: 'left' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 500, color: '#C7C7CF' }} htmlFor="login-email">
              Email
            </label>
            <div style={{
              width: '100%',
              height: '52px',
              backgroundColor: 'rgba(22, 22, 27, 0.75)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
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
              e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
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
                  color: '#FFFFFF',
                  fontSize: '0.92rem',
                  fontFamily: 'inherit',
                  padding: 0
                }}
              />
            </div>
          </div>

          {/* Password Field */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '18px', textAlign: 'left' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 500, color: '#C7C7CF' }} htmlFor="login-password">
              Password
            </label>
            <div style={{
              width: '100%',
              height: '52px',
              backgroundColor: 'rgba(22, 22, 27, 0.75)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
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
              e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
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
                  color: '#FFFFFF',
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
                  color: '#7E7E88',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '4px',
                  transition: 'color 0.2s ease'
                }}
                onMouseOver={(e) => e.currentTarget.style.color = '#FFFFFF'}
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
                color: '#8E8E98'
              }}
            >
              <span style={{
                width: '18px',
                height: '18px',
                borderRadius: '5px',
                border: rememberMe ? '1.5px solid #DFA752' : '1.5px solid rgba(255, 255, 255, 0.15)',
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
                color: '#DFA752',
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
            disabled={loading}
            style={{
              width: '100%',
              height: '52px',
              background: 'linear-gradient(135deg, #F0BA54 0%, #D8982D 100%)',
              color: '#0F0F12',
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
            {loading ? 'Logging in...' : (
              <>
                <span>Log in</span>
                <span style={{ fontSize: '1.1rem', fontWeight: 600 }}>→</span>
              </>
            )}
          </button>
        </form>

        {/* Social Login Divider */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          textAlign: 'center',
          color: '#7E7E88',
          fontSize: '0.82rem',
          margin: '22px 0'
        }}>
          <div style={{ flex: 1, borderBottom: '1px solid rgba(255, 255, 255, 0.08)', marginRight: '14px' }} />
          <span>or</span>
          <div style={{ flex: 1, borderBottom: '1px solid rgba(255, 255, 255, 0.08)', marginLeft: '14px' }} />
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
              backgroundColor: 'rgba(22, 22, 27, 0.72)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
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
              e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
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
              backgroundColor: 'rgba(22, 22, 27, 0.72)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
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
              e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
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
          <p style={{ margin: 0, fontSize: '0.86rem', color: '#8E8E98' }}>
            Don't have an account?{' '}
            <Link 
              to="/register" 
              style={{ 
                color: '#DFA752', 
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

      {/* Forgot Password Modal with Luxury Dark Glass Styling */}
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
            maxWidth: '380px',
            backgroundColor: 'rgba(16, 16, 20, 0.95)',
            border: '1px solid rgba(223, 167, 82, 0.3)',
            borderRadius: '24px',
            padding: '28px 24px',
            position: 'relative',
            boxShadow: '0 25px 50px rgba(0, 0, 0, 0.9)',
            boxSizing: 'border-box',
            textAlign: 'left'
          }}>
            <button 
              type="button"
              onClick={() => setForgotModalOpen(false)}
              aria-label="Close modal"
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                background: 'transparent',
                border: 'none',
                color: '#8E8E98',
                cursor: 'pointer',
                padding: '4px'
              }}
            >
              <X size={20} />
            </button>

            <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#FFFFFF', margin: '0 0 8px 0' }}>
              Reset Password
            </h3>
            <p style={{ fontSize: '0.86rem', color: '#8E8E98', margin: '0 0 20px 0', lineHeight: 1.4 }}>
              Enter your email to receive a secure recovery link.
            </p>

            {resetSent ? (
              <div style={{
                padding: '14px',
                borderRadius: '12px',
                backgroundColor: 'rgba(34, 197, 94, 0.12)',
                border: '1px solid rgba(34, 197, 94, 0.3)',
                color: '#4ADE80',
                fontSize: '0.88rem',
                textAlign: 'center'
              }}>
                Password reset link has been sent to your email!
              </div>
            ) : (
              <form onSubmit={handleResetSubmit}>
                <div style={{
                  width: '100%',
                  height: '48px',
                  backgroundColor: 'rgba(24, 24, 30, 0.8)',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0 14px',
                  gap: '10px',
                  marginBottom: '18px'
                }}>
                  <Mail size={16} color="#7E7E88" />
                  <input 
                    type="email"
                    placeholder="Enter your email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    required
                    style={{
                      flex: 1,
                      background: 'transparent',
                      border: 'none',
                      outline: 'none',
                      color: '#FFFFFF',
                      fontSize: '0.9rem'
                    }}
                  />
                </div>

                <button 
                  type="submit"
                  style={{
                    width: '100%',
                    height: '46px',
                    background: 'linear-gradient(135deg, #F0BA54 0%, #D8982D 100%)',
                    color: '#0F0F12',
                    border: 'none',
                    borderRadius: '12px',
                    fontSize: '0.92rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Send Reset Link
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
