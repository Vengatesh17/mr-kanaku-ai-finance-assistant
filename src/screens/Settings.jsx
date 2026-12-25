import React from 'react';
import { Check, Monitor, Moon, Settings as SettingsIcon, Sun, User } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

const THEME_OPTIONS = [
  {
    id: 'dark',
    label: 'Dark',
    description: 'Premium Black & Gold appearance',
    icon: Moon
  },
  {
    id: 'light',
    label: 'Light',
    description: 'Elegant White & Gold appearance',
    icon: Sun
  },
  {
    id: 'system',
    label: 'System',
    description: 'Automatically follows your device appearance',
    icon: Monitor
  }
];

function MiniDashboardCanvas({ mode }) {
  const isDark = mode === 'dark';
  const bgMain = isDark ? '#0B0E14' : '#F5F7FA';
  const bgSidebar = isDark ? '#090B10' : '#FFFFFF';
  const bgCard = isDark ? '#151A23' : '#FFFFFF';
  const border = isDark ? '#252A34' : '#E2E8F0';
  const textBar = isDark ? '#475569' : '#CBD5E1';
  const income = isDark ? '#22C55E' : '#15803D';
  const expense = isDark ? '#EF4444' : '#DC2626';
  const gold = '#D4AF37';

  return (
    <div style={{ display: 'flex', width: '100%', height: '100%', backgroundColor: bgMain }}>
      {/* Mini Sidebar */}
      <div
        style={{
          width: '24%',
          backgroundColor: bgSidebar,
          borderRight: `1px solid ${border}`,
          padding: '9px 6px',
          display: 'flex',
          flexDirection: 'column',
          gap: '5px',
          flexShrink: 0
        }}
      >
        <div style={{ width: '75%', height: '6px', borderRadius: '3px', backgroundColor: gold, marginBottom: '4px' }} />
        <div style={{ width: '100%', height: '7px', borderRadius: '3px', backgroundColor: 'rgba(212, 175, 55, 0.25)', border: `1px solid ${gold}` }} />
        <div style={{ width: '85%', height: '5px', borderRadius: '3px', backgroundColor: textBar, opacity: 0.7 }} />
        <div style={{ width: '70%', height: '5px', borderRadius: '3px', backgroundColor: textBar, opacity: 0.55 }} />
        <div style={{ width: '80%', height: '5px', borderRadius: '3px', backgroundColor: textBar, opacity: 0.55 }} />
      </div>

      {/* Mini Main Area */}
      <div style={{ flex: 1, padding: '8px', display: 'flex', flexDirection: 'column', gap: '7px', minWidth: 0 }}>
        {/* Mini Top Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ width: '36%', height: '6px', borderRadius: '3px', backgroundColor: textBar }} />
          <div style={{ display: 'flex', gap: '4px' }}>
            <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: bgCard, border: `1px solid ${border}` }} />
            <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: gold }} />
          </div>
        </div>

        {/* Mini KPI Row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
          {[gold, income, expense].map((accent, idx) => (
            <div
              key={idx}
              style={{
                backgroundColor: bgCard,
                border: `1px solid ${border}`,
                borderRadius: '5px',
                padding: '5px',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px'
              }}
            >
              <div style={{ width: '55%', height: '3px', borderRadius: '2px', backgroundColor: textBar, opacity: 0.7 }} />
              <div style={{ width: '85%', height: '5px', borderRadius: '2px', backgroundColor: accent }} />
            </div>
          ))}
        </div>

        {/* Mini Chart Card */}
        <div
          style={{
            flex: 1,
            backgroundColor: bgCard,
            border: `1px solid ${border}`,
            borderRadius: '6px',
            padding: '6px 8px',
            display: 'flex',
            alignItems: 'flex-end',
            gap: '5px'
          }}
        >
          {[42, 68, 52, 84, 62, 92, 74].map((h, i) => (
            <div
              key={i}
              style={{
                flex: 1,
                height: `${h}%`,
                borderRadius: '2px 2px 0 0',
                backgroundColor: i === 5 ? gold : i % 2 === 0 ? income : textBar,
                opacity: i === 5 ? 1 : 0.72
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function ThemePreview({ mode }) {
  if (mode === 'system') {
    return (
      <div className="theme-preview-box" style={{ position: 'relative' }} aria-hidden="true">
        <div style={{ width: '50%', height: '100%', overflow: 'hidden', position: 'relative' }}>
          <div style={{ width: '200%', height: '100%' }}>
            <MiniDashboardCanvas mode="dark" />
          </div>
        </div>
        <div
          style={{
            width: '50%',
            height: '100%',
            overflow: 'hidden',
            position: 'relative',
            borderLeft: '2px solid #D4AF37'
          }}
        >
          <div style={{ width: '200%', height: '100%', marginLeft: '-100%' }}>
            <MiniDashboardCanvas mode="light" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="theme-preview-box" aria-hidden="true">
      <MiniDashboardCanvas mode={mode} />
    </div>
  );
}

export default function Settings() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const userName = localStorage.getItem('mr_kanaku_user_name') || 'MR Kanaku User';
  const userEmail = localStorage.getItem('mr_kanaku_user_email') || 'Authenticated Account';

  return (
    <div className="container page-container animate-fade-in">
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <div
          style={{
            width: '42px',
            height: '42px',
            borderRadius: '12px',
            backgroundColor: 'var(--gold-soft)',
            border: '1px solid var(--gold-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--gold-text)',
            flexShrink: 0
          }}
        >
          <SettingsIcon size={20} />
        </div>
        <div>
          <h2 style={{ margin: 0, fontSize: 'clamp(1.45rem, 2.2vw, 1.85rem)', color: 'var(--text-primary)' }}>
            Settings
          </h2>
          <p style={{ margin: '2px 0 0', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Manage your appearance preferences and account details.
          </p>
        </div>
      </div>

      {/* Appearance Section */}
      <section className="glass glass-card" style={{ marginBottom: '22px' }}>
        <div style={{ marginBottom: '18px' }}>
          <h3 style={{ margin: '0 0 4px', fontSize: '1.1rem', color: 'var(--text-primary)' }}>
            Appearance
          </h3>
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            Choose how MR Kanaku looks on this device. Your preference is saved automatically.
            {theme === 'system'
              ? ` Currently following device appearance (${resolvedTheme === 'dark' ? 'Dark' : 'Light'}).`
              : ''}
          </p>
        </div>

        <div
          className="settings-theme-grid"
          role="radiogroup"
          aria-label="Theme appearance"
        >
          {THEME_OPTIONS.map((option) => {
            const Icon = option.icon;
            const isSelected = theme === option.id;

            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setTheme(option.id)}
                className={`theme-option-card ${isSelected ? 'is-selected' : ''}`}
              >
                <ThemePreview mode={option.id} />

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', width: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '9px',
                        backgroundColor: isSelected ? 'var(--gold-soft)' : 'var(--bg-muted)',
                        border: `1px solid ${isSelected ? 'var(--gold-border)' : 'var(--border-color)'}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: isSelected ? 'var(--gold-text)' : 'var(--text-secondary)',
                        flexShrink: 0
                      }}
                    >
                      <Icon size={16} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.94rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {option.label}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.35 }}>
                        {option.description}
                      </div>
                    </div>
                  </div>

                  {/* Gold Checkmark Indicator */}
                  <span
                    aria-hidden="true"
                    style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '50%',
                      backgroundColor: isSelected ? 'var(--gold)' : 'transparent',
                      border: `2px solid ${isSelected ? 'var(--gold)' : 'var(--border-strong)'}`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      color: 'var(--gold-btn-text)'
                    }}
                  >
                    {isSelected && <Check size={13} strokeWidth={3} />}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Read-only Account Summary */}
      <section className="glass glass-card">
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
