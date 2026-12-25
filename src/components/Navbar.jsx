import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LogOut,
  Bell,
  User,
  ChevronDown,
  AlertTriangle,
  ArrowUpRight,
  ShieldCheck,
  Settings,
  Menu
} from 'lucide-react';

export default function Navbar({ onLogout, onToggleMobileMenu, isMobileMenuOpen = false }) {
  const navigate = useNavigate();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const userName = localStorage.getItem('mr_kanaku_user_name') || 'MR Kanaku User';
  const userEmail = localStorage.getItem('mr_kanaku_user_email') || '';
  const avatarLetter = (userName || userEmail || 'U').trim().charAt(0).toUpperCase() || 'U';

  useEffect(() => {
    function handleClickOutside(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const dummyNotifications = [
    {
      id: 1,
      title: 'Dividend Credited',
      desc: '₹4,250.00 received from MR Wealth Fund',
      time: '10m ago',
      icon: ArrowUpRight,
      color: 'var(--income)'
    },
    {
      id: 2,
      title: 'Monthly Budget Alert',
      desc: 'You have reached 80% of your Dining limit',
      time: '2h ago',
      icon: AlertTriangle,
      color: 'var(--warning)'
    },
    {
      id: 3,
      title: 'Security Verified',
      desc: '2FA biometric authenticated successfully',
      time: '1d ago',
      icon: ShieldCheck,
      color: 'var(--gold-text)'
    }
  ];

  return (
    <nav className="app-navbar">
      <div className="app-navbar-inner">
        {/* Mobile Left Section: Hamburger Menu + Brand */}
        <div className="app-navbar-mobile-left">
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={onToggleMobileMenu}
            aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMobileMenuOpen}
          >
            <Menu size={20} />
          </button>
          <span
            className="mobile-nav-brand"
            onClick={() => navigate('/dashboard')}
          >
            <span className="text-gradient">MR</span>
            <span style={{ color: 'var(--text-primary)' }}>Kanaku</span>
          </span>
        </div>

        {/* Right Section: Notifications, Profile, Logout (no theme toggle here) */}
        <div className="app-navbar-actions">
          {/* Notifications Button & Dropdown */}
          <div style={{ position: 'relative' }} ref={notifRef}>
            <button
              type="button"
              className={`navbar-action-btn ${notificationsOpen ? 'is-open' : ''}`}
              onClick={() => {
                setNotificationsOpen((open) => !open);
                setProfileOpen(false);
              }}
              aria-label="Notifications"
            >
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Bell size={17} color="var(--gold-text)" />
                <span style={{
                  position: 'absolute',
                  top: -2,
                  right: -2,
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  background: 'var(--gold)'
                }} />
              </div>
              <span className="navbar-btn-label">Notifications</span>
            </button>

            {notificationsOpen && (
              <div className="navbar-dropdown navbar-dropdown-notif">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', paddingBottom: '8px', borderBottom: '1px solid var(--border-color)' }}>
                  <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>Recent Activity</span>
                  <span style={{ fontSize: '11px', color: 'var(--gold-text)', cursor: 'pointer', fontWeight: 600 }}>Mark all read</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {dummyNotifications.map((notif) => {
                    const NIcon = notif.icon;
                    return (
                      <div key={notif.id} style={{
                        display: 'flex',
                        gap: '12px',
                        padding: '10px',
                        borderRadius: '10px',
                        background: 'var(--bg-card-subtle)',
                        border: '1px solid var(--border-color)',
                        alignItems: 'flex-start'
                      }}>
                        <div style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '8px',
                          background: 'var(--bg-muted)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}>
                          <NIcon size={15} color={notif.color} />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-primary)' }}>{notif.title}</span>
                            <span style={{ fontSize: '10px', color: 'var(--text-muted)', flexShrink: 0 }}>{notif.time}</span>
                          </div>
                          <p style={{ fontSize: '11.5px', color: 'var(--text-secondary)', margin: '3px 0 0', lineHeight: 1.4 }}>{notif.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Profile Button with Dropdown */}
          <div style={{ position: 'relative' }} ref={profileRef}>
            <button
              type="button"
              className={`navbar-action-btn navbar-profile-btn ${profileOpen ? 'is-open' : ''}`}
              onClick={() => {
                setProfileOpen((open) => !open);
                setNotificationsOpen(false);
              }}
              aria-label="Profile"
            >
              <div style={{
                width: '28px',
                height: '28px',
                borderRadius: '50%',
                background: 'var(--gold)',
                color: 'var(--gold-btn-text)',
                fontSize: '13px',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                {avatarLetter}
              </div>
              <span className="navbar-btn-label" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                Profile
              </span>
              <ChevronDown
                size={15}
                color="var(--text-secondary)"
                className="navbar-btn-label"
                style={{ transform: profileOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}
              />
            </button>

            {profileOpen && (
              <div className="navbar-dropdown navbar-dropdown-profile">
                <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {userName}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--gold-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {userEmail || 'MR Kanaku Account'}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '6px' }}>
                  <button
                    type="button"
                    className="navbar-dropdown-item"
                    onClick={() => { setProfileOpen(false); navigate('/profile'); }}
                  >
                    <User size={15} color="var(--gold-text)" />
                    <span>My Profile</span>
                  </button>

                  <button
                    type="button"
                    className="navbar-dropdown-item"
                    onClick={() => { setProfileOpen(false); navigate('/settings'); }}
                  >
                    <Settings size={15} color="var(--gold-text)" />
                    <span>Account Settings</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Logout Button */}
          <button
            type="button"
            className="navbar-action-btn navbar-logout-btn"
            onClick={onLogout}
            aria-label="Logout"
          >
            <LogOut size={16} strokeWidth={2.4} />
            <span className="navbar-btn-label">Logout</span>
          </button>
        </div>
      </div>
    </nav>
  );
}
