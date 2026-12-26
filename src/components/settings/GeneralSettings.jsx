import React from 'react';
import { Globe, Coins, Calendar, Languages, User } from 'lucide-react';
import { SettingsCard, SettingsRow } from './SettingsUI';

const TIMEZONES = [
  { value: 'Asia/Kolkata', label: 'India Standard Time (Asia/Kolkata)' },
  { value: 'UTC', label: 'Coordinated Universal Time (UTC)' },
  { value: 'Asia/Dubai', label: 'Gulf Standard Time (Asia/Dubai)' },
  { value: 'Asia/Singapore', label: 'Singapore Time (Asia/Singapore)' },
  { value: 'Europe/London', label: 'London (Europe/London)' },
  { value: 'America/New_York', label: 'Eastern Time (America/New_York)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (America/Los_Angeles)' }
];

export default function GeneralSettings({ prefs, onUpdateField }) {
  const userName = localStorage.getItem('mr_kanaku_user_name') || 'MR Kanaku User';
  const userEmail = localStorage.getItem('mr_kanaku_user_email') || 'Authenticated Account';
  const initial = (userName || userEmail || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="st-section-stack">
      <SettingsCard title="Account" description="Your active MR Kanaku account identity.">
        <div className="st-account-strip">
          <div className="st-account-avatar">{initial || <User size={18} />}</div>
          <div style={{ minWidth: 0 }}>
            <div className="st-account-name">{userName}</div>
            <div className="st-account-email">{userEmail}</div>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard
        title="Regional & Display"
        description="Timezone affects reporting periods, monthly summaries, and quiet hours."
      >
        <SettingsRow
          icon={Coins}
          title="Currency"
          description="MR Kanaku uses Indian Rupees (₹) across all calculations and reports."
          control={<span className="st-readonly-pill">INR (₹)</span>}
        />
        <SettingsRow
          icon={Languages}
          title="Language"
          description="Application interface language."
          control={<span className="st-readonly-pill">English</span>}
        />
        <SettingsRow
          icon={Calendar}
          title="Date Format"
          description="Standard format used across transactions and statements."
          control={<span className="st-readonly-pill">DD MMM YYYY</span>}
        />
        <SettingsRow
          icon={Globe}
          title="Timezone"
          description="Used for smart alerts, reminders, and overnight quiet hours."
          control={
            <select
              aria-label="Timezone"
              className="st-select"
              value={prefs?.timezone || 'Asia/Kolkata'}
              onChange={(e) => onUpdateField('timezone', e.target.value)}
            >
              {TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
          }
        />
      </SettingsCard>
    </div>
  );
}
