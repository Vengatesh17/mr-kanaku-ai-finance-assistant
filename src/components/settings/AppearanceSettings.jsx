import React from 'react';
import { Check, Moon, Sun, Monitor } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { SettingsCard } from './SettingsUI';

const THEME_OPTIONS = [
  {
    id: 'dark',
    label: 'Dark',
    subtitle: 'Black + Gold',
    icon: Moon,
    previewClass: 'is-dark'
  },
  {
    id: 'light',
    label: 'Light',
    subtitle: 'White + Gold',
    icon: Sun,
    previewClass: 'is-light'
  },
  {
    id: 'system',
    label: 'System',
    subtitle: 'Follow device',
    icon: Monitor,
    previewClass: 'is-system'
  }
];

function ThemePreview({ variant }) {
  return (
    <div className={`st-theme-preview ${variant}`} aria-hidden="true">
      <div className="st-tp-sidebar">
        <span className="st-tp-dot is-gold" />
        <span className="st-tp-nav" />
        <span className="st-tp-nav" />
        <span className="st-tp-nav" />
      </div>
      <div className="st-tp-main">
        <div className="st-tp-bar" />
        <div className="st-tp-cards">
          <span className="st-tp-card" />
          <span className="st-tp-card" />
        </div>
        <div className="st-tp-chart">
          <span className="st-tp-accent" />
        </div>
      </div>
    </div>
  );
}

export default function AppearanceSettings() {
  const { theme, resolvedTheme, setTheme } = useTheme();

  return (
    <div className="st-section-stack">
      <SettingsCard
        title="Theme"
        description={
          theme === 'system'
            ? `Automatically matching your device appearance (currently ${resolvedTheme === 'dark' ? 'Dark' : 'Light'}).`
            : 'Choose your preferred MR Kanaku visual theme. Saved automatically.'
        }
      >
        <div className="st-theme-grid" role="radiogroup" aria-label="Application theme">
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const selected = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`st-theme-card ${selected ? 'is-selected' : ''}`}
                onClick={() => setTheme(opt.id)}
              >
                <ThemePreview variant={opt.previewClass} />
                <div className="st-theme-meta">
                  <div className="st-theme-label-row">
                    <Icon size={15} />
                    <span className="st-theme-name">{opt.label}</span>
                    {selected && (
                      <span className="st-theme-check" aria-hidden="true">
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                  <span className="st-theme-sub">{opt.subtitle}</span>
                </div>
              </button>
            );
          })}
        </div>
      </SettingsCard>
    </div>
  );
}
