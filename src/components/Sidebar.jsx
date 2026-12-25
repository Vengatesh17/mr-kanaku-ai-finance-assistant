import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Receipt,
  Wallet,
  Target,
  FileText,
  BarChart3,
  TrendingUp,
  LineChart,
  Sparkles,
  Settings,
  User,
  HelpCircle,
  X
} from 'lucide-react';
import AiAdvisorLogo from './AiAdvisorLogo';

export default function Sidebar({ isMobileOpen = false, onCloseMobile }) {
  const location = useLocation();

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/transactions', label: 'Transactions', icon: Receipt },
    { path: '/budgets', label: 'Budget Planner', icon: Wallet },
    { path: '/goals', label: 'Goals', icon: Target },
    { path: '/reports', label: 'Reports', icon: FileText },
    { path: '/stocks', label: 'Stock Market', icon: LineChart },
    { path: '/analytics', label: 'Analytics', icon: BarChart3 },
    { path: '/investments', label: 'Investments', icon: TrendingUp },
    { path: '/chatbot', label: 'AI Advisor', icon: Sparkles, isAi: true },
    { path: '/settings', label: 'Settings', icon: Settings },
    { path: '/profile', label: 'Profile', icon: User },
    { path: '/help', label: 'Help Center', icon: HelpCircle },
  ];

  const handleNavClick = () => {
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {/* Dark backdrop overlay for mobile drawer */}
      {isMobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${isMobileOpen ? 'is-mobile-open' : ''}`}
        aria-label="Main navigation"
        style={{
          width: '260px',
          height: '100vh',
          position: 'fixed',
          top: 0,
          left: 0,
          display: 'flex',
          flexDirection: 'column',
          borderRight: '1px solid rgba(212, 157, 79, 0.16)',
          backgroundColor: 'rgba(7, 9, 13, 0.96)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          boxSizing: 'border-box'
        }}
      >
        {/* Fixed Logo Header + Mobile Close Button */}
        <div style={{
          padding: '22px 20px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
          borderBottom: '1px solid rgba(255, 255, 255, 0.05)'
        }}>
          <h1 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800, letterSpacing: '-0.02em', display: 'flex', alignItems: 'center' }}>
            <span className="text-gradient">MR </span>
            <span style={{ color: '#FFFFFF', marginLeft: '4px' }}>Kanaku</span>
          </h1>

          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Navigation Menu */}
        <nav
          className="sidebar-nav-scroll"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            padding: '16px 14px 28px',
            overflowY: 'auto',
            overflowX: 'hidden',
            flex: 1
          }}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              location.pathname === item.path ||
              (item.path === '/budgets' && location.pathname === '/budget-planner');

            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={handleNavClick}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px',
                  padding: '11px 16px',
                  borderRadius: '12px',
                  textDecoration: 'none',
                  color: isActive ? 'var(--primary-gold)' : 'var(--text-secondary)',
                  background: isActive ? 'rgba(223, 167, 82, 0.12)' : 'transparent',
                  border: isActive ? '1px solid rgba(223, 167, 82, 0.3)' : '1px solid transparent',
                  fontWeight: isActive ? '700' : '500',
                  fontSize: '0.92rem',
                  transition: 'all 0.2s ease',
                  boxSizing: 'border-box',
                  whiteSpace: 'nowrap'
                }}
                onMouseOver={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.color = '#FFFFFF';
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
                  }
                }}
                onMouseOut={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.color = 'var(--text-secondary)';
                    e.currentTarget.style.background = 'transparent';
                  }
                }}
              >
                {item.isAi ? (
                  <AiAdvisorLogo size="xs" glow={isActive} state={isActive ? 'active' : 'idle'} />
                ) : (
                  <Icon size={19} color={isActive ? 'var(--primary-gold)' : 'var(--text-secondary)'} style={{ flexShrink: 0 }} />
                )}
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
