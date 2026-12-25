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

  // Close dropdowns when clicking outside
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
      color: '#10B981'
    },
    {
      id: 2,
      title: 'Monthly Budget Alert',
      desc: 'You have reached 80% of your Dining limit',
      time: '2h ago',
      icon: AlertTriangle,
      color: '#F59E0B'
    },
    {
      id: 3,
      title: 'Security Verified',
      desc: '2FA biometric authenticated successfully',
      time: '1d ago',
      icon: ShieldCheck,
      color: '#DFA752'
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
            <span className="text-gradient">MR </span>
            <span style={{ color: '#FFFFFF' }}>Kanaku</span>
          </span>
        </div>

        {/* Right Section: Notifications, Profile, Logout */}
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
                <Bell size={17} color="#DFA752" />
                <span style={{
                  position: 'absolute',
                  top: -2,
                  right: -2,
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  background: '#DFA752',
                  boxShadow: '0 0 6px #DFA752'
                }} />
              </div>
              <span className="navbar-btn-label">Notifications</span>
            </button>

            {notificationsOpen && (
              <div className="navbar-dropdown navbar-dropdown-notif">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', paddingBottom: '8px', borderBottom: '1px solid rgba(255, 255, 255, 0.06)' }}>
                  <span style={{ fontSize: '14px', fontWeight: '700', color: '#FFF' }}>Recent Activity</span>
                  <span style={{ fontSize: '11px', color: 'var(--primary-gold)', cursor: 'pointer', fontWeight: '600' }}>Mark all read</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {dummyNotifications.map((notif) => {
                    const NIcon = notif.icon;
                    return (
                      <div key={notif.id} style={{
                        display: 'flex',
                        gap: '12px',
                        padding: '10px',
                        borderRadius: '10px',
                        background: 'rgba(255, 255, 255, 0.03)',
                        border: '1px solid rgba(255, 255, 255, 0.04)',
                        alignItems: 'flex-start'
                      }}>
                        <div style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '8px',
                          background: `${notif.color}18`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}>
                          <NIcon size={15} color={notif.color} />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontSize: '12.5px', fontWeight: '600', color: '#F1F5F9' }}>{notif.title}</span>
                            <span style={{ fontSize: '10px', color: '#64748B', flexShrink: 0 }}>{notif.time}</span>
                          </div>
                          <p style={{ fontSize: '11.5px', color: '#94A3B8', margin: '3px 0 0', lineHeight: '1.4' }}>{notif.desc}</p>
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
                background: 'linear-gradient(135deg, #FBE4A8 0%, #DFA752 100%)',
                color: '#0B0B0F',
                fontSize: '13px',
                fontWeight: '800',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 8px rgba(223, 167, 82, 0.35)',
                flexShrink: 0
              }}>
                {avatarLetter}
              </div>
              <span className="navbar-btn-label" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                Profile
              </span>
              <ChevronDown
                size={15}
                color="#94A3B8"
                className="navbar-btn-label"
                style={{ transform: profileOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}
              />
            </button>

            {profileOpen && (
              <div className="navbar-dropdown navbar-dropdown-profile">
                <div style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255, 255, 255, 0.06)' }}>
                  <div style={{ fontSize: '13px', fontWeight: '700', color: '#FFF', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {userName}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--primary-gold)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {userEmail || 'MR Kanaku Account'}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '6px' }}>
                  <button
                    type="button"
                    onClick={() => { setProfileOpen(false); navigate('/profile'); }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      background: 'transparent',
                      border: 'none',
                      color: '#E2E8F0',
                      fontSize: '13px',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'background 0.2s'
                    }}
                    onMouseOver={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)'}
                    onMouseOut={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <User size={15} color="#DFA752" />
                    <span>My Profile</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setProfileOpen(false); navigate('/settings'); }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      background: 'transparent',
                      border: 'none',
                      color: '#E2E8F0',
                      fontSize: '13px',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'background 0.2s'
                    }}
                    onMouseOver={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)'}
                    onMouseOut={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <Settings size={15} color="#DFA752" />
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
