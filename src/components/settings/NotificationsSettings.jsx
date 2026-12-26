import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CheckCircle2,
  FileBarChart2,
  Lock,
  Moon,
  PiggyBank,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Target,
  TrendingDown,
  Wallet
} from 'lucide-react';
import ModalPortal from '../ModalPortal';
import {
  SettingsCard,
  SettingsExpandable,
  SettingsRow,
  SettingsSwitch
} from './SettingsUI';

const TIMEZONES = [
  { value: 'Asia/Kolkata', label: 'India Standard Time (Asia/Kolkata)' },
  { value: 'UTC', label: 'Coordinated Universal Time (UTC)' },
  { value: 'Asia/Dubai', label: 'Gulf Standard Time (Asia/Dubai)' },
  { value: 'Asia/Singapore', label: 'Singapore Time (Asia/Singapore)' },
  { value: 'Europe/London', label: 'London (Europe/London)' },
  { value: 'America/New_York', label: 'Eastern Time (America/New_York)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (America/Los_Angeles)' }
];

const DEFAULT_MANDATORY_SECURITY = [
  { key: 'critical', label: 'Critical Security Alerts' },
  { key: 'unauth', label: 'Unauthorized Access Warnings' },
  { key: 'login', label: 'Suspicious Login Monitoring' },
  { key: 'approval', label: 'AI Financial Action Approvals' },
  { key: 'isolation', label: 'Authentication & Session Isolation' }
];

export default function NotificationsSettings({
  prefs,
  mandatorySecurity,
  loading,
  saving,
  error,
  onRetry,
  onUpdateField,
  onUpdateNested,
  onReset
}) {
  const [resetModalOpen, setResetModalOpen] = useState(false);

  if (loading && !prefs) {
    return (
      <div className="st-section-stack">
        <SettingsCard title="Financial Alerts" description="Loading your notification preferences…">
          <div className="st-skeleton-stack">
            <div className="st-skeleton-row" />
            <div className="st-skeleton-row" />
            <div className="st-skeleton-row" />
          </div>
        </SettingsCard>
      </div>
    );
  }

  if (!prefs) {
    return (
      <div className="st-section-stack">
        <SettingsCard title="Notifications" description="Unable to load notification preferences.">
          <div className="st-inline-error">
            <span>{error || 'Could not retrieve settings from the server.'}</span>
            {onRetry && (
              <button type="button" className="st-btn-secondary" onClick={onRetry}>
                <RefreshCw size={13} />
                <span>Retry</span>
              </button>
            )}
          </div>
        </SettingsCard>
      </div>
    );
  }

  const securityItems =
    Array.isArray(mandatorySecurity) && mandatorySecurity.length > 0
      ? mandatorySecurity
      : DEFAULT_MANDATORY_SECURITY;

  const lowBalanceMissingThreshold =
    prefs.lowBalanceAlerts &&
    (prefs.lowBalanceThreshold === null ||
      prefs.lowBalanceThreshold === undefined ||
      prefs.lowBalanceThreshold === '');

  const incomeMissingDay =
    prefs.incomeReminderSchedule?.enabled &&
    (prefs.incomeReminderSchedule?.expectedDay === null ||
      prefs.incomeReminderSchedule?.expectedDay === undefined ||
      prefs.incomeReminderSchedule?.expectedDay === '');

  return (
    <div className="st-section-stack">
      {error && (
        <div className="st-inline-error" role="alert">
          <span>{error}</span>
          {onRetry && (
            <button type="button" className="st-btn-secondary" onClick={onRetry}>
              <RefreshCw size={13} />
              <span>Reload</span>
            </button>
          )}
        </div>
      )}

      {/* 1. Financial Alerts */}
      <SettingsCard
        title="Financial Alerts"
        description="Configure proactive alerts. Thresholds appear only when an alert is enabled; disabling hides settings without erasing your saved values."
      >
        <SettingsRow
          icon={AlertTriangle}
          title="Budget Warnings"
          description="Warn when category spending approaches its monthly budget limit."
          control={
            <SettingsSwitch
              label="Budget Warnings"
              checked={prefs.budgetWarningAlerts}
              onChange={(val) => onUpdateField('budgetWarningAlerts', val)}
            />
          }
        >
          <SettingsExpandable open={Boolean(prefs.budgetWarningAlerts)}>
            <div className="st-field-grid st-field-grid-1">
              <label className="st-field">
                <span>Warning threshold (%)</span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={prefs.budgetWarningPct ?? 80}
                  onChange={(e) => onUpdateField('budgetWarningPct', e.target.value)}
                />
              </label>
            </div>
            <p className="st-field-hint">
              Budget limit reached is fixed at 100%, and budget exceeded triggers above 100%.
            </p>
          </SettingsExpandable>
        </SettingsRow>

        <SettingsRow
          icon={Bell}
          title="Budget Limit Reached (100%)"
          description="Notify when spending hits exactly 100% of a category budget."
          control={
            <SettingsSwitch
              label="Budget Limit Reached"
              checked={prefs.budgetLimitAlerts}
              onChange={(val) => onUpdateField('budgetLimitAlerts', val)}
            />
          }
        />

        <SettingsRow
          icon={ShieldAlert}
          title="Budget Exceeded (>100%)"
          description="High-priority alert when spending goes over a configured budget."
          control={
            <SettingsSwitch
              label="Budget Exceeded"
              checked={prefs.budgetExceededAlerts}
              onChange={(val) => onUpdateField('budgetExceededAlerts', val)}
            />
          }
        />

        <SettingsRow
          icon={TrendingDown}
          title="Overspending Alerts"
          description="Alert when recorded monthly expenses exceed recorded monthly income."
          control={
            <SettingsSwitch
              label="Overspending Alerts"
              checked={prefs.overspendingAlerts}
              onChange={(val) => onUpdateField('overspendingAlerts', val)}
            />
          }
        />

        <SettingsRow
          icon={Wallet}
          title="Low Recorded Balance"
          description="Alert when your cumulative recorded balance drops below a minimum amount."
          control={
            <SettingsSwitch
              label="Low Recorded Balance"
              checked={prefs.lowBalanceAlerts}
              onChange={(val) => onUpdateField('lowBalanceAlerts', val)}
            />
          }
        >
          <SettingsExpandable open={Boolean(prefs.lowBalanceAlerts)}>
            <div className="st-field-grid st-field-grid-1">
              <label className="st-field">
                <span>Minimum balance threshold (₹)</span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  placeholder="e.g. 5000"
                  value={prefs.lowBalanceThreshold ?? ''}
                  onChange={(e) =>
                    onUpdateField('lowBalanceThreshold', e.target.value === '' ? null : e.target.value)
                  }
                />
              </label>
            </div>
            {lowBalanceMissingThreshold && (
              <p className="st-field-warn">Enter a threshold amount before saving Low Recorded Balance alerts.</p>
            )}
          </SettingsExpandable>
        </SettingsRow>

        <SettingsRow
          icon={PiggyBank}
          title="Low Savings Rate"
          description="Alert when actual monthly savings fall below your target percentage."
          control={
            <SettingsSwitch
              label="Low Savings Rate"
              checked={prefs.lowSavingsAlerts}
              onChange={(val) => onUpdateField('lowSavingsAlerts', val)}
            />
          }
        >
          <SettingsExpandable open={Boolean(prefs.lowSavingsAlerts)}>
            <div className="st-field-grid st-field-grid-1">
              <label className="st-field">
                <span>Savings target (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={prefs.savingsTargetPct ?? 20}
                  onChange={(e) => onUpdateField('savingsTargetPct', e.target.value)}
                />
              </label>
            </div>
          </SettingsExpandable>
        </SettingsRow>

        <SettingsRow
          icon={AlertTriangle}
          title="Unusual Spending Detection"
          description="Flag category spikes compared against your 3-month spending history."
          control={
            <SettingsSwitch
              label="Unusual Spending Detection"
              checked={prefs.unusualSpendingAlerts}
              onChange={(val) => onUpdateField('unusualSpendingAlerts', val)}
            />
          }
        >
          <SettingsExpandable open={Boolean(prefs.unusualSpendingAlerts)}>
            <div className="st-field-grid">
              <label className="st-field">
                <span>Increase threshold (%)</span>
                <input
                  type="number"
                  min={10}
                  max={500}
                  value={prefs.unusualSpendingThresholdPct ?? 50}
                  onChange={(e) => onUpdateField('unusualSpendingThresholdPct', e.target.value)}
                />
              </label>
              <label className="st-field">
                <span>Minimum difference (₹)</span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={prefs.unusualSpendingMinDiff ?? 1000}
                  onChange={(e) => onUpdateField('unusualSpendingMinDiff', e.target.value)}
                />
              </label>
            </div>
          </SettingsExpandable>
        </SettingsRow>

        <SettingsRow
          icon={TrendingDown}
          title="Financial Health Decline"
          description="Notify if your Financial Health Score drops noticeably month-over-month."
          control={
            <SettingsSwitch
              label="Financial Health Decline"
              checked={prefs.healthDeclineAlerts}
              onChange={(val) => onUpdateField('healthDeclineAlerts', val)}
            />
          }
        >
          <SettingsExpandable open={Boolean(prefs.healthDeclineAlerts)}>
            <div className="st-field-grid st-field-grid-1">
              <label className="st-field">
                <span>Drop threshold (points)</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={prefs.healthDeclineThreshold ?? 10}
                  onChange={(e) => onUpdateField('healthDeclineThreshold', e.target.value)}
                />
              </label>
            </div>
          </SettingsExpandable>
        </SettingsRow>

        <SettingsRow
          icon={CheckCircle2}
          title="Goal Achievement Alerts"
          description="Celebrate once when a savings goal reaches its target amount."
          control={
            <SettingsSwitch
              label="Goal Achievement Alerts"
              checked={prefs.goalAchievementAlerts}
              onChange={(val) => onUpdateField('goalAchievementAlerts', val)}
            />
          }
        />

        <SettingsRow
          icon={FileBarChart2}
          title="Monthly Financial Summary"
          description="Notify once when a completed month’s summary is ready to review."
          control={
            <SettingsSwitch
              label="Monthly Financial Summary"
              checked={prefs.monthlySummaryAlerts}
              onChange={(val) => onUpdateField('monthlySummaryAlerts', val)}
            />
          }
        />
      </SettingsCard>

      {/* 2. Financial Reminders */}
      <SettingsCard
        title="Financial Reminders"
        description="Optional reminders for expected income and upcoming savings goal deadlines."
      >
        <SettingsRow
          icon={CalendarClock}
          title="Income Reminders"
          description="Remind if expected income has not been recorded yet. Never auto-creates transactions."
          control={
            <SettingsSwitch
              label="Income Reminders"
              checked={prefs.incomeReminderSchedule?.enabled}
              onChange={(val) => onUpdateNested('incomeReminderSchedule', 'enabled', val)}
            />
          }
        >
          <SettingsExpandable open={Boolean(prefs.incomeReminderSchedule?.enabled)}>
            <div className="st-field-grid">
              <label className="st-field">
                <span>Reminder label</span>
                <input
                  type="text"
                  maxLength={80}
                  placeholder="e.g. Monthly Salary"
                  value={prefs.incomeReminderSchedule?.label || ''}
                  onChange={(e) => onUpdateNested('incomeReminderSchedule', 'label', e.target.value)}
                />
              </label>
              <label className="st-field">
                <span>Expected day (1–31)</span>
                <input
                  type="number"
                  min={1}
                  max={31}
                  placeholder="e.g. 1 or 31"
                  value={prefs.incomeReminderSchedule?.expectedDay ?? ''}
                  onChange={(e) =>
                    onUpdateNested(
                      'incomeReminderSchedule',
                      'expectedDay',
                      e.target.value === '' ? null : e.target.value
                    )
                  }
                />
              </label>
              <label className="st-field">
                <span>Expected amount (optional ₹)</span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  placeholder="Optional"
                  value={prefs.incomeReminderSchedule?.expectedAmount ?? ''}
                  onChange={(e) =>
                    onUpdateNested(
                      'incomeReminderSchedule',
                      'expectedAmount',
                      e.target.value === '' ? null : e.target.value
                    )
                  }
                />
              </label>
              <label className="st-field">
                <span>Frequency</span>
                <select
                  className="st-select st-select-full"
                  value={prefs.incomeReminderSchedule?.frequency || 'monthly'}
                  onChange={(e) => onUpdateNested('incomeReminderSchedule', 'frequency', e.target.value)}
                >
                  <option value="monthly">Monthly</option>
                  <option value="biweekly">Biweekly</option>
                  <option value="weekly">Weekly</option>
                </select>
              </label>
              <label className="st-field">
                <span>Grace period (days)</span>
                <input
                  type="number"
                  min={0}
                  max={14}
                  value={prefs.incomeReminderSchedule?.graceDays ?? 2}
                  onChange={(e) => onUpdateNested('incomeReminderSchedule', 'graceDays', e.target.value)}
                />
              </label>
            </div>
            {incomeMissingDay && (
              <p className="st-field-warn">Select an expected day (1–31) before saving Income Reminders.</p>
            )}
          </SettingsExpandable>
        </SettingsRow>

        <SettingsRow
          icon={Target}
          title="Goal Deadline Reminders"
          description="Send a reminder before upcoming target dates on incomplete goals."
          control={
            <SettingsSwitch
              label="Goal Deadline Reminders"
              checked={prefs.goalDeadlineAlerts}
              onChange={(val) => onUpdateField('goalDeadlineAlerts', val)}
            />
          }
        >
          <SettingsExpandable open={Boolean(prefs.goalDeadlineAlerts)}>
            <div className="st-field-grid st-field-grid-1">
              <label className="st-field">
                <span>Remind before deadline (days)</span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={prefs.goalReminderDays ?? 7}
                  onChange={(e) => onUpdateField('goalReminderDays', e.target.value)}
                />
              </label>
            </div>
          </SettingsExpandable>
        </SettingsRow>
      </SettingsCard>

      {/* 3. Quiet Hours */}
      <SettingsCard
        title="Quiet Hours"
        description="Pause nonessential financial popups during your chosen hours. Alerts are still logged to history."
      >
        <SettingsRow
          icon={Moon}
          title="Enable Quiet Hours"
          description="Supports overnight schedules (e.g. 22:00 to 07:00). Mandatory security alerts are never muted."
          control={
            <SettingsSwitch
              label="Enable Quiet Hours"
              checked={prefs.quietHours?.enabled}
              onChange={(val) => onUpdateNested('quietHours', 'enabled', val)}
            />
          }
        >
          <SettingsExpandable open={Boolean(prefs.quietHours?.enabled)}>
            <div className="st-field-grid">
              <label className="st-field">
                <span>Start time</span>
                <input
                  type="time"
                  value={prefs.quietHours?.startTime || '22:00'}
                  onChange={(e) => onUpdateNested('quietHours', 'startTime', e.target.value)}
                />
              </label>
              <label className="st-field">
                <span>End time</span>
                <input
                  type="time"
                  value={prefs.quietHours?.endTime || '07:00'}
                  onChange={(e) => onUpdateNested('quietHours', 'endTime', e.target.value)}
                />
              </label>
              <label className="st-field st-field-span-2">
                <span>Timezone</span>
                <select
                  className="st-select st-select-full"
                  value={prefs.timezone || 'Asia/Kolkata'}
                  onChange={(e) => onUpdateField('timezone', e.target.value)}
                >
                  {TIMEZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </SettingsExpandable>
        </SettingsRow>
      </SettingsCard>

      {/* 4. Mandatory Security Notifications */}
      <SettingsCard
        title="Mandatory Security Notifications"
        description="Core security protections are always active and cannot be disabled."
      >
        {securityItems.map((item) => (
          <SettingsRow
            key={item.key}
            icon={Lock}
            title={item.label}
            control={
              <span className="st-status-pill is-locked">
                <Lock size={11} aria-hidden="true" />
                <span>Always On</span>
              </span>
            }
          />
        ))}
      </SettingsCard>

      {/* Reset Defaults Row */}
      <SettingsCard>
        <SettingsRow
          icon={RotateCcw}
          title="Reset Financial Notification Defaults"
          description="Restore alert toggles, thresholds, reminders, and quiet hours. Security settings and financial records are untouched."
          control={
            <button
              type="button"
              className="st-btn-secondary"
              disabled={saving}
              onClick={() => setResetModalOpen(true)}
            >
              <RotateCcw size={14} />
              <span>Reset Defaults</span>
            </button>
          }
        />
      </SettingsCard>

      {resetModalOpen && (
        <ModalPortal>
          <div
            className="security-modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-notif-title"
            onClick={() => setResetModalOpen(false)}
          >
            <div className="security-modal-card" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
              <div className="security-modal-header">
                <h3 id="reset-notif-title" style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Reset Financial Preferences?
                </h3>
              </div>
              <div className="security-modal-body">
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  This resets financial alert toggles, thresholds, quiet hours, and reminder schedules back to defaults. Your security settings, 2FA, and financial records will not be affected.
                </p>
              </div>
              <div className="security-modal-footer">
                <button type="button" className="st-btn-secondary" onClick={() => setResetModalOpen(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="st-btn-primary"
                  disabled={saving}
                  onClick={() => {
                    setResetModalOpen(false);
                    onReset?.();
                  }}
                >
                  Reset Defaults
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
