import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LogOut,
  Bell,
  User,
  ChevronDown,
  AlertTriangle,
  AlertOctagon,
  BellRing,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Info,
  Settings,
  Menu
} from 'lucide-react';
import { useSecurityNotifications } from '../context/SecurityNotificationContext';

function formatRelativeTime(isoDate) {
  if (!isoDate) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function getNotifVisual(severity, category) {
  if (category === 'financial') {
    switch (severity) {
      case 'high':
        return { Icon: AlertOctagon, color: 'var(--expense)' };
      case 'warning':
        return { Icon: AlertTriangle, color: 'var(--warning)' };
      case 'reminder':
        return { Icon: BellRing, color: 'var(--gold-text)' };
      case 'success':
        return { Icon: CheckCircle2, color: 'var(--income)' };
      default:
        return { Icon: Info, color: 'var(--gold-text)' };
    }
  }
  switch (severity) {
    case 'critical':
      return { Icon: ShieldAlert, color: 'var(--error)' };
    case 'high':
      return { Icon: AlertOctagon, color: 'var(--error)' };
    case 'warning':
      return { Icon: AlertTriangle, color: 'var(--warning)' };
    case 'reminder':
      return { Icon: BellRing, color: 'var(--gold-text)' };
    case 'success':
      return { Icon: ShieldCheck, color: 'var(--income)' };
    default:
      return { Icon: Info, color: 'var(--gold-text)' };
  }
}

export default function Navbar({ onLogout, onToggleMobileMenu, isMobileMenuOpen = false }) {
  const navigate = useNavigate();
  const {
    notifications,
    unreadCount,
    pendingAiActions,
    refreshNotifications,
    markAsRead,
    markAllRead,
    openAiAction
  } = useSecurityNotifications();

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState('all'); // 'all' | 'financial' | 'security'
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

  const totalBadge = unreadCount + pendingAiActions.length;
  const filteredNotifications = notifications.filter((n) => {
    if (notifFilter === 'financial') return n.category === 'financial';
    if (notifFilter === 'ai') return n.category === 'ai';
    if (notifFilter === 'unread') return !n.read;
    if (notifFilter === 'security') return n.category !== 'financial' && n.category !== 'ai';
    return true;
  });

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
                const next = !notificationsOpen;
                setNotificationsOpen(next);
                setProfileOpen(false);
                if (next) refreshNotifications();
              }}
              aria-label={`Notifications${totalBadge > 0 ? ` (${totalBadge} unread)` : ''}`}
            >
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Bell size={17} color="var(--gold-text)" />
                {totalBadge > 0 && (
                  <span className="navbar-notif-badge" aria-hidden="true">
                    {totalBadge > 9 ? '9+' : totalBadge}
                  </span>
                )}
              </div>
              <span className="navbar-btn-label">Notifications</span>
            </button>

            {notificationsOpen && (
              <div className="navbar-dropdown navbar-dropdown-notif">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', paddingBottom: '8px', borderBottom: '1px solid var(--border-color)' }}>
                  <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Alerts & Activity
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        fontSize: '11px',
                        color: 'var(--gold-text)',
                        cursor: 'pointer',
                        fontWeight: 600,
                        padding: 0
                      }}
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                {/* Category filter pills inside the single notification center */}
                <div className="navbar-notif-tabs" role="tablist" aria-label="Filter notifications">
                  {[
                    ['all', 'All'],
                    ['financial', 'Financial'],
                    ['security', 'Security'],
                    ['ai', 'AI'],
                    ['unread', 'Unread']
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={notifFilter === key}
                      className={`navbar-notif-tab ${notifFilter === key ? 'is-active' : ''}`}
                      onClick={() => setNotifFilter(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Pending AI action approvals */}
                {pendingAiActions.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '10px' }}>
                    {pendingAiActions.map((act) => (
                      <button
                        key={act.actionId}
                        type="button"
                        onClick={() => {
                          setNotificationsOpen(false);
                          openAiAction(act);
                        }}
                        className="navbar-notif-item is-unread"
                        style={{ width: '100%', textAlign: 'left', cursor: 'pointer', borderColor: 'var(--gold-border)' }}
                      >
                        <div className="navbar-notif-icon">
                          <ShieldAlert size={15} color="var(--gold-text)" />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--gold-text)' }}>
                            Action Required: {act.title}
                          </div>
                          <p style={{ fontSize: '11.5px', color: 'var(--text-secondary)', margin: '2px 0 0' }}>
                            Tap to review and approve or reject
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '300px', overflowY: 'auto' }}>
                  {filteredNotifications.length === 0 ? (
                    <div style={{ padding: '18px 8px', textAlign: 'center', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                      {notifFilter === 'financial' ? 'No financial alerts right now.' : notifFilter === 'security' ? 'No security alerts right now.' : 'No notifications right now.'}
                    </div>
                  ) : (
                    filteredNotifications.slice(0, 20).map((notif) => {
                      const { Icon: NIcon, color } = getNotifVisual(notif.severity, notif.category);
                      const isResolved = notif.category === 'financial' && notif.active === false;
                      return (
                        <div
                          key={notif.id}
                          onClick={() => {
                            if (!notif.read) markAsRead(notif.id);
                            if (notif.actionUrl) {
                              setNotificationsOpen(false);
                              navigate(notif.actionUrl);
                            }
                          }}
                          className={`navbar-notif-item ${!notif.read ? 'is-unread' : ''} ${isResolved ? 'is-resolved' : ''}`}
                          style={{ cursor: !notif.read || notif.actionUrl ? 'pointer' : 'default' }}
                        >
                          <div className="navbar-notif-icon">
                            <NIcon size={15} color={color} />
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                              <span style={{ fontSize: '12.5px', fontWeight: notif.read ? 600 : 700, color: 'var(--text-primary)' }}>
                                {notif.title}
                              </span>
                              <span style={{ fontSize: '10px', color: 'var(--text-muted)', flexShrink: 0 }}>
                                {formatRelativeTime(notif.createdAt)}
                              </span>
                            </div>
                            <p style={{ fontSize: '11.5px', color: 'var(--text-secondary)', margin: '3px 0 0', lineHeight: 1.4 }}>
                              {notif.description}
                            </p>
                            {(notif.amountOrPct || isResolved || notif.actionUrl) && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '5px', flexWrap: 'wrap' }}>
                                {notif.amountOrPct && (
                                  <span className="security-toast-metric font-numeric">{notif.amountOrPct}</span>
                                )}
                                {isResolved && (
                                  <span className="navbar-notif-resolved-pill">Resolved</span>
                                )}
                                {notif.actionUrl && (
                                  <span style={{ fontSize: '10.5px', color: 'var(--gold-text)', fontWeight: 600, marginLeft: 'auto' }}>
                                    Open →
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px solid var(--border-color)', textAlign: 'right' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setNotificationsOpen(false);
                      navigate('/settings');
                    }}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-secondary)',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      padding: 0
                    }}
                  >
                    Manage security settings →
                  </button>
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
