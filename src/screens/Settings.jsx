import React from 'react';
import { User } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import SecuritySettings from '../components/SecuritySettings';

export default function Settings({ onLogout }) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const userName = localStorage.getItem('mr_kanaku_user_name') || 'MR Kanaku User';
  const userEmail = localStorage.getItem('mr_kanaku_user_email') || 'Authenticated Account';

  return (
    <div className="container page-container animate-fade-in">
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ margin: 0, fontSize: 'clamp(1.45rem, 2.2vw, 1.85rem)', color: 'var(--text-primary)' }}>
          Settings
        </h2>
      </div>

      {/* Appearance Section */}
      <section className="glass glass-card settings-row-card" style={{ marginBottom: '16px', padding: '20px 24px' }}>
        <div style={{ minWidth: 0 }}>
          <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>
            Appearance
          </h3>
          {theme === 'system' && (
            <span style={{ display: 'block', marginTop: '4px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Active: {resolvedTheme === 'dark' ? 'Dark' : 'Light'}
            </span>
          )}
        </div>

        <select
          id="theme-select"
          aria-label="Theme"
          value={theme}
          onChange={(e) => setTheme(e.target.value)}
          className="settings-theme-select"
        >
          <option value="dark">Dark</option>
          <option value="light">Light</option>
          <option value="system">System</option>
        </select>
      </section>

      {/* Security Section */}
      <SecuritySettings onLogout={onLogout} />

      {/* Account Information Section */}
      <section className="glass glass-card" style={{ padding: '20px 24px', marginTop: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              backgroundColor: 'var(--gold)',
              color: 'var(--gold-btn-text)',
              fontWeight: 800,
              fontSize: '1rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            {(userName || userEmail || 'U').trim().charAt(0).toUpperCase() || <User size={18} />}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {userName}
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {userEmail}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
