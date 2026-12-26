import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Clock,
  Sliders,
  CalendarClock
} from 'lucide-react';
import { settingsService } from '../services/settingsService';
import { useSecurityNotifications } from '../context/SecurityNotificationContext';
import ModalPortal from './ModalPortal';

const ALERT_TOGGLES = [
  { key: 'budgetWarningAlerts', title: 'Budget Warnings', desc: 'Alert when category spending reaches your warning percentage.' },
  { key: 'budgetLimitAlerts', title: 'Budget Limit Reached (100%)', desc: 'Alert when spending hits exactly 100% of a category budget.' },
  { key: 'budgetExceededAlerts', title: 'Budget Exceeded (>100%)', desc: 'High-priority alert when spending exceeds a configured budget.' },
  { key: 'overspendingAlerts', title: 'Overspending Alerts', desc: 'Alert when recorded monthly expenses exceed recorded income.' },
  { key: 'lowBalanceAlerts', title: 'Low Recorded Balance', desc: 'Alert when cumulative recorded balance drops below your threshold.' },
  { key: 'lowSavingsAlerts', title: 'Low Savings Rate', desc: 'Alert when actual monthly savings fall below your savings target.' },
  { key: 'unusualSpendingAlerts', title: 'Unusual Spending Detection', desc: 'Alert when category spending spikes above 3-month history.' },
  { key: 'healthDeclineAlerts', title: 'Financial Health Decline', desc: 'Alert when your score drops by your configured point threshold.' },
  { key: 'goalDeadlineAlerts', title: 'Goal Deadline Reminders', desc: 'Remind before upcoming target dates on incomplete goals.' },
  { key: 'goalAchievementAlerts', title: 'Goal Achievement Alerts', desc: 'Celebrate once when a savings goal reaches its target.' },
  { key: 'monthlySummaryAlerts', title: 'Monthly Financial Summary', desc: 'Notify once when a completed month summary is ready.' }
];

const TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles'
];

export default function NotificationPreferencesSettings() {
  const { pushLocalToast } = useSecurityNotifications();
  const [prefs, setPrefs] = useState(null);
  const [mandatorySecurity, setMandatorySecurity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await settingsService.getNotificationSettings();
      setPrefs(res.preferences);
      setMandatorySecurity(res.mandatorySecurity || []);
      setDirty(false);
    } catch (err) {
      setError(err?.message || 'Unable to load notification preferences.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const updateField = (key, value) => {
    setPrefs((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setSuccess('');
    setError('');
  };

  const updateNested = (section, key, value) => {
    setPrefs((prev) => ({
      ...prev,
      [section]: {
        ...(prev?.[section] || {}),
        [key]: value
      }
    }));
    setDirty(true);
    setSuccess('');
    setError('');
  };

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!prefs || saving) return;

    // Client-side pre-checks matching backend rules
    if (prefs.lowBalanceAlerts && (prefs.lowBalanceThreshold === null || prefs.lowBalanceThreshold === '')) {
      setError('Set a low balance threshold before enabling Low Recorded Balance alerts.');
      return;
    }
    if (prefs.incomeReminderSchedule?.enabled && !prefs.incomeReminderSchedule?.expectedDay) {
      setError('Select an expected income day (1–31) before enabling Income Reminders.');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    const payload = {
      budgetWarningAlerts: Boolean(prefs.budgetWarningAlerts),
      budgetLimitAlerts: Boolean(prefs.budgetLimitAlerts),
      budgetExceededAlerts: Boolean(prefs.budgetExceededAlerts),
      overspendingAlerts: Boolean(prefs.overspendingAlerts),
      lowBalanceAlerts: Boolean(prefs.lowBalanceAlerts),
      lowSavingsAlerts: Boolean(prefs.lowSavingsAlerts),
      unusualSpendingAlerts: Boolean(prefs.unusualSpendingAlerts),
      healthDeclineAlerts: Boolean(prefs.healthDeclineAlerts),
      goalDeadlineAlerts: Boolean(prefs.goalDeadlineAlerts),
      goalAchievementAlerts: Boolean(prefs.goalAchievementAlerts),
      monthlySummaryAlerts: Boolean(prefs.monthlySummaryAlerts),
      budgetWarningPct: Number(prefs.budgetWarningPct),
      lowBalanceThreshold:
        prefs.lowBalanceThreshold === '' || prefs.lowBalanceThreshold === null
          ? null
          : Number(prefs.lowBalanceThreshold),
      savingsTargetPct: Number(prefs.savingsTargetPct),
      unusualSpendingThresholdPct: Number(prefs.unusualSpendingThresholdPct),
      unusualSpendingMinDiff: Number(prefs.unusualSpendingMinDiff),
      healthDeclineThreshold: Number(prefs.healthDeclineThreshold),
      goalReminderDays: Number(prefs.goalReminderDays),
      incomeReminderSchedule: {
        enabled: Boolean(prefs.incomeReminderSchedule?.enabled),
        expectedDay:
          prefs.incomeReminderSchedule?.expectedDay === '' || prefs.incomeReminderSchedule?.expectedDay === null
            ? null
            : Number(prefs.incomeReminderSchedule.expectedDay),
        expectedAmount:
          prefs.incomeReminderSchedule?.expectedAmount === '' || prefs.incomeReminderSchedule?.expectedAmount === null
            ? null
            : Number(prefs.incomeReminderSchedule.expectedAmount),
        frequency: prefs.incomeReminderSchedule?.frequency || 'monthly',
        graceDays: Number(prefs.incomeReminderSchedule?.graceDays ?? 2),
        label: (prefs.incomeReminderSchedule?.label || 'Expected Income').trim()
      },
      quietHours: {
        enabled: Boolean(prefs.quietHours?.enabled),
        startTime: prefs.quietHours?.startTime || '22:00',
        endTime: prefs.quietHours?.endTime || '07:00'
      },
      aiAnalysis: {
        onDemandEnabled: Boolean(prefs.aiAnalysis?.onDemandEnabled),
        monthlyAutoReviewEnabled: Boolean(prefs.aiAnalysis?.monthlyAutoReviewEnabled)
      },
      timezone: prefs.timezone || 'Asia/Kolkata'
    };

    try {
      const res = await settingsService.updateNotificationSettings(payload);
      setPrefs(res.preferences);
      setDirty(false);
      setSuccess(res.message || 'Preferences saved.');
      pushLocalToast({
        severity: 'success',
        title: 'Notification Preferences Saved',
        description: 'Smart alert settings and thresholds were updated. Mandatory security alerts remain active.'
      });
    } catch (err) {
      setError(err?.message || 'Failed to save notification preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmReset = async () => {
    setResetModalOpen(false);
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await settingsService.resetNotificationSettings();
      setPrefs(res.preferences);
      setDirty(false);
      setSuccess(res.message || 'Financial preferences reset to defaults.');
      pushLocalToast({
        severity: 'info',
        title: 'Preferences Reset',
        description: 'Financial alert defaults restored. Security settings were not changed.'
      });
    } catch (err) {
      setError(err?.message || 'Failed to reset preferences.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="glass glass-card notif-prefs-card" style={{ padding: '20px 24px', marginTop: '16px' }}>
      <div className="notif-prefs-header">
        <div>
          <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <Bell size={16} color="var(--gold-text)" />
            <span>Notifications</span>
          </h3>
          <p className="security-row-desc" style={{ marginTop: '3px' }}>
            Customize smart financial alerts, thresholds, quiet hours, and optional AI analysis.
          </p>
        </div>
        {dirty && <span className="fhs-provisional-pill">Unsaved changes</span>}
      </div>

      {error && (
        <div className="security-inline-error" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '12px', flexWrap: 'wrap' }}>
          <span>{error}</span>
          {!prefs && (
            <button type="button" className="security-btn-outline" onClick={loadSettings}>
              <RefreshCw size={13} /> Retry
            </button>
          )}
        </div>
      )}
      {success && <div className="security-inline-success" style={{ marginBottom: '12px' }}>{success}</div>}

      {loading && !prefs ? (
        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0 }}>Loading notification preferences…</p>
      ) : prefs ? (
        <form onSubmit={handleSave} className="notif-prefs-form">
          {/* 1. Smart Financial Alerts */}
          <div className="notif-subsection">
            <h4 className="notif-subhead">Smart Financial Alerts</h4>
            <div className="security-rows-list">
              {ALERT_TOGGLES.map((item) => (
                <div key={item.key} className="security-setting-row">
                  <div style={{ minWidth: 0 }}>
                    <span className="security-row-title">{item.title}</span>
                    <p className="security-row-desc">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(prefs[item.key])}
                    aria-label={item.title}
                    className={`security-switch ${prefs[item.key] ? 'is-on' : ''}`}
                    onClick={() => updateField(item.key, !prefs[item.key])}
                  >
                    <span />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Financial Thresholds */}
          <div className="notif-subsection">
            <h4 className="notif-subhead"><Sliders size={14} /> Financial Thresholds</h4>
            <div className="notif-grid-inputs">
              <label className="security-field">
                <span>Budget Warning (%)</span>
                <input type="number" min={1} max={99} value={prefs.budgetWarningPct} onChange={(e) => updateField('budgetWarningPct', e.target.value)} />
              </label>
              <label className="security-field">
                <span>Low Balance Threshold (₹, blank = off)</span>
                <input type="number" min={0} step="any" placeholder="Disabled" value={prefs.lowBalanceThreshold ?? ''} onChange={(e) => updateField('lowBalanceThreshold', e.target.value === '' ? null : e.target.value)} />
              </label>
              <label className="security-field">
                <span>Savings Target (%)</span>
                <input type="number" min={0} max={100} value={prefs.savingsTargetPct} onChange={(e) => updateField('savingsTargetPct', e.target.value)} />
              </label>
              <label className="security-field">
                <span>Unusual Spending (%)</span>
                <input type="number" min={10} max={500} value={prefs.unusualSpendingThresholdPct} onChange={(e) => updateField('unusualSpendingThresholdPct', e.target.value)} />
              </label>
              <label className="security-field">
                <span>Unusual Spending Min Diff (₹)</span>
                <input type="number" min={0} step="any" value={prefs.unusualSpendingMinDiff} onChange={(e) => updateField('unusualSpendingMinDiff', e.target.value)} />
              </label>
              <label className="security-field">
                <span>Health Decline Threshold (pts)</span>
                <input type="number" min={1} max={100} value={prefs.healthDeclineThreshold} onChange={(e) => updateField('healthDeclineThreshold', e.target.value)} />
              </label>
              <label className="security-field">
                <span>Goal Deadline Reminder (days)</span>
                <input type="number" min={1} max={60} value={prefs.goalReminderDays} onChange={(e) => updateField('goalReminderDays', e.target.value)} />
              </label>
            </div>
            <p className="notif-hint-note">
              Budget limit reached is fixed at 100%, and budget exceeded triggers above 100%.
            </p>
          </div>

          {/* 3. Reminder Schedules */}
          <div className="notif-subsection">
            <h4 className="notif-subhead"><CalendarClock size={14} /> Reminder Schedules (Income)</h4>
            <div className="security-setting-row">
              <div>
                <span className="security-row-title">Enable Income Reminders</span>
                <p className="security-row-desc">Inactive by default. Never creates income transactions automatically.</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(prefs.incomeReminderSchedule?.enabled)}
                className={`security-switch ${prefs.incomeReminderSchedule?.enabled ? 'is-on' : ''}`}
                onClick={() => updateNested('incomeReminderSchedule', 'enabled', !prefs.incomeReminderSchedule?.enabled)}
              >
                <span />
              </button>
            </div>
            <div className="notif-grid-inputs" style={{ marginTop: '10px' }}>
              <label className="security-field">
                <span>Label</span>
                <input type="text" maxLength={80} value={prefs.incomeReminderSchedule?.label || ''} onChange={(e) => updateNested('incomeReminderSchedule', 'label', e.target.value)} />
              </label>
              <label className="security-field">
                <span>Expected Day (1–31)</span>
                <input type="number" min={1} max={31} placeholder="e.g. 5 or 31" value={prefs.incomeReminderSchedule?.expectedDay ?? ''} onChange={(e) => updateNested('incomeReminderSchedule', 'expectedDay', e.target.value === '' ? null : e.target.value)} />
              </label>
              <label className="security-field">
                <span>Expected Amount (optional ₹)</span>
                <input type="number" min={0} step="any" placeholder="Optional" value={prefs.incomeReminderSchedule?.expectedAmount ?? ''} onChange={(e) => updateNested('incomeReminderSchedule', 'expectedAmount', e.target.value === '' ? null : e.target.value)} />
              </label>
              <label className="security-field">
                <span>Frequency</span>
                <select className="fhr-select" style={{ height: '40px' }} value={prefs.incomeReminderSchedule?.frequency || 'monthly'} onChange={(e) => updateNested('incomeReminderSchedule', 'frequency', e.target.value)}>
                  <option value="monthly">Monthly</option>
                  <option value="biweekly">Biweekly</option>
                  <option value="weekly">Weekly</option>
                </select>
              </label>
              <label className="security-field">
                <span>Grace Period (days)</span>
                <input type="number" min={0} max={14} value={prefs.incomeReminderSchedule?.graceDays ?? 2} onChange={(e) => updateNested('incomeReminderSchedule', 'graceDays', e.target.value)} />
              </label>
            </div>
          </div>

          {/* 4. Quiet Hours */}
          <div className="notif-subsection">
            <h4 className="notif-subhead"><Clock size={14} /> Quiet Hours</h4>
            <div className="security-setting-row">
              <div>
                <span className="security-row-title">Suppress Nonessential Popups During Quiet Hours</span>
                <p className="security-row-desc">Notifications are still saved to history. Supports overnight ranges (e.g. 22:00–07:00).</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(prefs.quietHours?.enabled)}
                className={`security-switch ${prefs.quietHours?.enabled ? 'is-on' : ''}`}
                onClick={() => updateNested('quietHours', 'enabled', !prefs.quietHours?.enabled)}
              >
                <span />
              </button>
            </div>
            <div className="notif-grid-inputs" style={{ marginTop: '10px' }}>
              <label className="security-field">
                <span>Start Time</span>
                <input type="time" value={prefs.quietHours?.startTime || '22:00'} onChange={(e) => updateNested('quietHours', 'startTime', e.target.value)} />
              </label>
              <label className="security-field">
                <span>End Time</span>
                <input type="time" value={prefs.quietHours?.endTime || '07:00'} onChange={(e) => updateNested('quietHours', 'endTime', e.target.value)} />
              </label>
              <label className="security-field">
                <span>Timezone</span>
                <select className="fhr-select" style={{ height: '40px' }} value={prefs.timezone || 'Asia/Kolkata'} onChange={(e) => updateField('timezone', e.target.value)}>
                  {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
                </select>
              </label>
            </div>
          </div>

          {/* 5. AI Analysis Preferences */}
          <div className="notif-subsection">
            <h4 className="notif-subhead"><Sparkles size={14} /> AI Analysis Preferences</h4>
            <div className="security-rows-list">
              <div className="security-setting-row">
                <div>
                  <span className="security-row-title">On-Demand Gemini AI Analysis</span>
                  <p className="security-row-desc">Only anonymized summaries are processed when you click Analyze. Never affects deterministic scores.</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(prefs.aiAnalysis?.onDemandEnabled)}
                  className={`security-switch ${prefs.aiAnalysis?.onDemandEnabled ? 'is-on' : ''}`}
                  onClick={() => updateNested('aiAnalysis', 'onDemandEnabled', !prefs.aiAnalysis?.onDemandEnabled)}
                >
                  <span />
                </button>
              </div>
              <div className="security-setting-row">
                <div>
                  <span className="security-row-title">Monthly AI Financial Review (Opt-In)</span>
                  <p className="security-row-desc">Off by default. On Render free-tier hosting, runs via safe catch-up when you return.</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(prefs.aiAnalysis?.monthlyAutoReviewEnabled)}
                  className={`security-switch ${prefs.aiAnalysis?.monthlyAutoReviewEnabled ? 'is-on' : ''}`}
                  onClick={() => updateNested('aiAnalysis', 'monthlyAutoReviewEnabled', !prefs.aiAnalysis?.monthlyAutoReviewEnabled)}
                >
                  <span />
                </button>
              </div>
            </div>
          </div>

          {/* 6. Mandatory Security Notifications (Locked / Read-Only) */}
          <div className="notif-subsection">
            <h4 className="notif-subhead"><Lock size={14} /> Mandatory Security Notifications (Locked)</h4>
            <div className="security-rows-list">
              {(mandatorySecurity.length > 0 ? mandatorySecurity : [
                { key: 'critical', label: 'Critical Security Alerts' },
                { key: 'unauth', label: 'Unauthorized Access Warnings' },
                { key: 'login', label: 'Suspicious Login Monitoring' },
                { key: 'approval', label: 'AI Financial Action Approvals' }
              ]).map((m) => (
                <div key={m.key} className="security-setting-row" style={{ opacity: 0.85 }}>
                  <span className="security-row-title">{m.label}</span>
                  <span className="security-status-pill is-enabled" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Lock size={10} /> Always On
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Action Bar */}
          <div className="notif-prefs-actions">
            <button type="button" className="security-btn-outline" disabled={saving} onClick={() => setResetModalOpen(true)}>
              <RotateCcw size={14} /> Reset Defaults
            </button>
            <button type="submit" className="security-btn-primary" disabled={saving || !dirty}>
              <Save size={14} /> {saving ? 'Saving…' : 'Save Preferences'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Reset Confirmation Modal */}
      {resetModalOpen && (
        <ModalPortal>
          <div className="security-modal-overlay" role="dialog" aria-modal="true" onClick={() => setResetModalOpen(false)}>
            <div className="security-modal-card" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
              <div className="security-modal-header">
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Reset Financial Preferences?</h3>
              </div>
              <div className="security-modal-body">
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  This resets financial alert toggles, thresholds, quiet hours, and reminder schedules back to defaults. Your security settings, 2FA, and financial records will not be affected.
                </p>
              </div>
              <div className="security-modal-footer">
                <button type="button" className="security-btn-secondary" onClick={() => setResetModalOpen(false)}>Cancel</button>
                <button type="button" className="security-btn-primary" onClick={handleConfirmReset}>Reset Defaults</button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </section>
  );
}
