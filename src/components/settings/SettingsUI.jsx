import React from 'react';
import { RotateCcw, Save } from 'lucide-react';

export function SettingsCard({ title, description, badge, children, className = '' }) {
  return (
    <section className={`st-card ${className}`}>
      {(title || description || badge) && (
        <header className="st-card-header">
          <div style={{ minWidth: 0 }}>
            {title && <h3 className="st-card-title">{title}</h3>}
            {description && <p className="st-card-desc">{description}</p>}
          </div>
          {badge}
        </header>
      )}
      <div className="st-card-body">{children}</div>
    </section>
  );
}

export function SettingsRow({
  icon: Icon,
  title,
  description,
  badge,
  control,
  children,
  danger = false
}) {
  return (
    <div className="st-row">
      <div className="st-row-main">
        <div className="st-row-left">
          {Icon && (
            <span className={`st-row-icon ${danger ? 'is-danger' : ''}`} aria-hidden="true">
              <Icon size={17} />
            </span>
          )}
          <div className="st-row-copy">
            <div className="st-row-title-line">
              <span className="st-row-title">{title}</span>
              {badge}
            </div>
            {description && <p className="st-row-desc">{description}</p>}
          </div>
        </div>
        {control && <div className="st-row-control">{control}</div>}
      </div>
      {children}
    </div>
  );
}

export function SettingsSwitch({ checked, onChange, disabled = false, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-label={label}
      disabled={disabled}
      className={`st-switch ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

export function SettingsExpandable({ open, children }) {
  if (!open) return null;
  return <div className="st-expandable">{children}</div>;
}

export function SettingsSaveBar({ dirty, saving, onSave, onDiscard, statusMessage }) {
  if (!dirty && !statusMessage) return null;
  return (
    <div className={`st-save-bar ${dirty ? 'is-dirty' : 'is-saved'}`} role="region" aria-label="Save settings">
      <div className="st-save-bar-info">
        {dirty ? (
          <>
            <span className="st-unsaved-dot" aria-hidden="true" />
            <span>You have unsaved changes</span>
          </>
        ) : (
          <span>{statusMessage}</span>
        )}
      </div>
      {dirty && (
        <div className="st-save-bar-actions">
          <button type="button" className="st-btn-secondary" disabled={saving} onClick={onDiscard}>
            <RotateCcw size={14} />
            <span>Discard</span>
          </button>
          <button type="button" className="st-btn-primary" disabled={saving} onClick={onSave}>
            <Save size={14} />
            <span>{saving ? 'Saving…' : 'Save Changes'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
