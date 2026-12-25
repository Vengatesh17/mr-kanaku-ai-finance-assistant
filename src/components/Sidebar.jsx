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
      >
        {/* Logo Header + Mobile Close Button */}
        <div style={{
          padding: '20px 20px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
          borderBottom: '1px solid var(--border-color)'
        }}>
          <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span className="text-gradient">MR</span>
            <span style={{ color: 'var(--text-primary)' }}>Kanaku</span>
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
        <nav className="sidebar-nav-scroll">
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
                className={`sidebar-link ${isActive ? 'is-active' : ''}`}
              >
                {item.isAi ? (
                  <AiAdvisorLogo size="xs" glow={false} state={isActive ? 'active' : 'idle'} />
                ) : (
                  <Icon
                    size={19}
                    color={isActive ? 'var(--gold-text)' : 'var(--text-secondary)'}
                    style={{ flexShrink: 0 }}
                  />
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
