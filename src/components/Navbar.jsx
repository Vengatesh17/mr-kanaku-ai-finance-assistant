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
  Settings
} from 'lucide-react';

export default function Navbar({ onLogout }) {
  const navigate = useNavigate();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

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
      title: "Dividend Credited",
      desc: "₹4,250.00 received from MR Wealth Fund",
      time: "10m ago",
      icon: ArrowUpRight,
      color: "#10B981"
    },
    {
      id: 2,
      title: "Monthly Budget Alert",
      desc: "You have reached 80% of your Dining limit",
      time: "2h ago",
      icon: AlertTriangle,
      color: "#F59E0B"
    },
    {
      id: 3,
      title: "Security Verified",
      desc: "2FA biometric authenticated successfully",
      time: "1d ago",
      icon: ShieldCheck,
      color: "#DFA752"
    }
  ];

  return (
    <nav style={{
      position: 'sticky',
      top: 0,
      zIndex: 80,
      background: 'rgba(11, 11, 15, 0.85)',
      backdropFilter: 'blur(16px)',
      WebkitBackdropFilter: 'blur(16px)',
      borderBottom: '1px solid rgba(255, 255, 255, 0.07)',
      padding: '12px 0'
    }}>
      <div style={{
        maxWidth: '1440px',
        margin: '0 auto',
        padding: '0 28px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        width: '100%',
        boxSizing: 'border-box'
      }}>
        {/* Right Section: Notifications, Profile, Logout ONLY */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>

          {/* Notifications Button & Dropdown */}
          <div style={{ position: 'relative' }} ref={notifRef}>
            <button
              onClick={() => setNotificationsOpen(!notificationsOpen)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '9px',
                padding: '8px 16px',
                minWidth: '135px',
                height: '42px',
                borderRadius: '12px',
                background: notificationsOpen ? 'rgba(223, 167, 82, 0.12)' : 'rgba(21, 21, 26, 0.7)',
                border: notificationsOpen ? '1px solid var(--primary-gold)' : '1px solid rgba(255, 255, 255, 0.09)',
                color: notificationsOpen ? 'var(--primary-gold)' : '#E2E2E8',
                fontSize: '13.5px',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                boxSizing: 'border-box'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.borderColor = 'rgba(223, 167, 82, 0.5)';
                e.currentTarget.style.background = 'rgba(26, 26, 34, 0.9)';
              }}
              onMouseOut={(e) => {
                if (!notificationsOpen) {
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.09)';
                  e.currentTarget.style.background = 'rgba(21, 21, 26, 0.7)';
                }
              }}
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
              <span>Notifications</span>
            </button>

            {/* Notifications Menu */}
            {notificationsOpen && (
              <div style={{
                position: 'absolute',
                top: '50px',
                right: 0,
                width: '320px',
                background: '#121217',
                border: '1px solid rgba(223, 167, 82, 0.3)',
                borderRadius: '16px',
                padding: '16px',
                boxShadow: '0 15px 35px rgba(0, 0, 0, 0.8), 0 0 20px rgba(223, 167, 82, 0.1)',
                zIndex: 200,
                animation: 'fadeIn 0.2s ease'
              }}>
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
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '12.5px', fontWeight: '600', color: '#F1F5F9' }}>{notif.title}</span>
                            <span style={{ fontSize: '10px', color: '#64748B' }}>{notif.time}</span>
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
              onClick={() => setProfileOpen(!profileOpen)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '6px 16px 6px 10px',
                minWidth: '160px',
                height: '42px',
                borderRadius: '12px',
                background: profileOpen ? 'rgba(223, 167, 82, 0.12)' : 'rgba(21, 21, 26, 0.7)',
                border: profileOpen ? '1px solid var(--primary-gold)' : '1px solid rgba(255, 255, 255, 0.09)',
                color: '#FFFFFF',
                fontSize: '13.5px',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                boxSizing: 'border-box'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.borderColor = 'rgba(223, 167, 82, 0.5)';
                e.currentTarget.style.background = 'rgba(26, 26, 34, 0.9)';
              }}
              onMouseOut={(e) => {
                if (!profileOpen) {
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.09)';
                  e.currentTarget.style.background = 'rgba(21, 21, 26, 0.7)';
                }
              }}
            >
              {/* Gold Circular Avatar Badge */}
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
                U
              </div>
              <span style={{ flex: 1, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                Profile
              </span>
              <ChevronDown size={15} color="#94A3B8" style={{ transform: profileOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
            </button>

            {/* Profile Menu Dropdown */}
            {profileOpen && (
              <div style={{
                position: 'absolute',
                top: '50px',
                right: 0,
                width: '210px',
                background: '#121217',
                border: '1px solid rgba(223, 167, 82, 0.3)',
                borderRadius: '16px',
                padding: '8px',
                boxShadow: '0 15px 35px rgba(0, 0, 0, 0.8), 0 0 20px rgba(223, 167, 82, 0.1)',
                zIndex: 200,
                animation: 'fadeIn 0.2s ease'
              }}>
                <div style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255, 255, 255, 0.06)' }}>
                  <div style={{ fontSize: '13px', fontWeight: '700', color: '#FFF' }}>MR Kanaku User</div>
                  <div style={{ fontSize: '11px', color: 'var(--primary-gold)' }}>Premium Tier Account</div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '6px' }}>
                  <button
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
            onClick={onLogout}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 18px',
              height: '42px',
              borderRadius: '12px',
              background: 'rgba(21, 21, 26, 0.7)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#F87171',
              fontSize: '13.5px',
              fontWeight: '600',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              boxSizing: 'border-box'
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.15)';
              e.currentTarget.style.borderColor = '#EF4444';
              e.currentTarget.style.color = '#FFFFFF';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.background = 'rgba(21, 21, 26, 0.7)';
              e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.35)';
              e.currentTarget.style.color = '#F87171';
            }}
          >
            <LogOut size={16} strokeWidth={2.4} />
            <span>Logout</span>
          </button>

        </div>
      </div>
    </nav>
  );
}
