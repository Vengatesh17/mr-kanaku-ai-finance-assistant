import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Bot,
  CalendarClock,
  FileText,
  Lock,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Target,
  Wallet
} from 'lucide-react';
import { securityService } from '../../services/securityService';
import { useSecurityNotifications } from '../../context/SecurityNotificationContext';
import {
  SettingsCard,
  SettingsExpandable,
  SettingsRow,
  SettingsSwitch
} from './SettingsUI';

const PERM_ITEMS = [
  {
    key: 'allowReadAnalysis',
    icon: BarChart3,
    title: 'Income & Expense Analysis',
    desc: 'Allow Gemini AI to analyze summarized income and expense totals.'
  },
  {
    key: 'allowBudgetSuggestions',
    icon: Wallet,
    title: 'Budget Recommendations',
    desc: 'Allow Gemini AI to propose monthly 50/30/20 category budgets.'
  },
  {
    key: 'allowGoalAnalysis',
    icon: Target,
    title: 'Goal Progress Analysis',
    desc: 'Allow Gemini AI to review savings goal progress and pacing.'
  },
  {
    key: 'allowReportGeneration',
    icon: FileText,
    title: 'Financial Report Insights',
    desc: 'Allow Gemini AI to explain authorized Financial Health Reports.'
  }
];

const CONFIRM_AI_ITEMS = [
  'Create, edit, or delete transactions',
  'Apply or replace monthly budgets',
  'Modify financial goals'
];

const BLOCKED_AI_ITEMS = [
  'Access other users’ financial records',
  'Read passwords, session tokens, or API keys',
  'Modify authentication or disable security protections',
  'Execute system commands or unrestricted database queries',
  'Transfer money automatically'
];

export default function AiPreferencesSettings({
  prefs,
  loadingPrefs,
  onUpdateNested
}) {
  const { pushLocalToast, refreshNotifications } = useSecurityNotifications();
  const [aiPerms, setAiPerms] = useState(null);
  const [loadingPerms, setLoadingPerms] = useState(true);
  const [permsError, setPermsError] = useState('');
  const [busyPermKey, setBusyPermKey] = useState('');

  const loadPermissions = useCallback(async () => {
    setLoadingPerms(true);
    setPermsError('');
    try {
      const res = await securityService.getAiPermissions();
      setAiPerms(
        res.permissions || {
          allowReadAnalysis: true,
          allowBudgetSuggestions: true,
          allowGoalAnalysis: true,
          allowReportGeneration: true
        }
      );
    } catch (err) {
      setPermsError(err?.message || 'Could not load AI permissions.');
    } finally {
      setLoadingPerms(false);
    }
  }, []);

  useEffect(() => {
    loadPermissions();
  }, [loadPermissions]);

  const handleTogglePerm = async (key) => {
    if (!aiPerms || busyPermKey) return;
    const prev = aiPerms;
    const next = { ...aiPerms, [key]: !aiPerms[key] };
    setAiPerms(next);
    setBusyPermKey(key);
    setPermsError('');
    try {
      const res = await securityService.updateAiPermissions({ [key]: next[key] });
      if (res.permissions) setAiPerms(res.permissions);
      pushLocalToast({
        severity: 'success',
        title: 'AI Permissions Updated',
        description: 'Your Gemini AI permission was saved and enforced on the backend.'
      });
      refreshNotifications();
    } catch (err) {
      setAiPerms(prev);
      setPermsError(err?.message || 'Could not save AI permission.');
      pushLocalToast({
        severity: 'warning',
        title: 'Permission Not Saved',
        description: 'Could not save changes. Previous setting was restored.'
      });
    } finally {
      setBusyPermKey('');
    }
  };

  return (
    <div className="st-section-stack">
      {/* AI Financial Analysis */}
      <SettingsCard
        title="AI Financial Analysis"
        description="Control when Gemini AI is allowed to generate personalized financial explanations."
      >
        {loadingPrefs && !prefs ? (
          <div className="st-skeleton-stack">
            <div className="st-skeleton-row" />
            <div className="st-skeleton-row" />
          </div>
        ) : prefs ? (
          <>
            <SettingsRow
              icon={Sparkles}
              title="On-Demand Gemini AI Analysis"
              description="Runs only when you explicitly request insights. Never modifies deterministic scores or reports."
              control={
                <SettingsSwitch
                  label="On-Demand Gemini AI Analysis"
                  checked={prefs.aiAnalysis?.onDemandEnabled}
                  onChange={(val) => onUpdateNested('aiAnalysis', 'onDemandEnabled', val)}
                />
              }
            />

            <SettingsRow
              icon={CalendarClock}
              title="Monthly AI Financial Review (Opt-In)"
              description="Off by default. Requires explicit opt-in before automatic monthly AI summaries are generated."
              control={
                <SettingsSwitch
                  label="Monthly AI Financial Review"
                  checked={prefs.aiAnalysis?.monthlyAutoReviewEnabled}
                  onChange={(val) => onUpdateNested('aiAnalysis', 'monthlyAutoReviewEnabled', val)}
                />
              }
            >
              <SettingsExpandable open={Boolean(prefs.aiAnalysis?.monthlyAutoReviewEnabled)}>
                <p className="st-field-hint" style={{ marginTop: 0 }}>
                  On Render free-tier hosting where idle services sleep, monthly reviews run via safe catch-up the next time you open MR Kanaku.
                </p>
              </SettingsExpandable>
            </SettingsRow>
          </>
        ) : (
          <p className="st-card-desc">AI analysis preferences are currently unavailable.</p>
        )}

        <div className="st-info-note">
          <Bot size={15} className="st-info-note-icon" aria-hidden="true" />
          <p>
            Only minimal, anonymized financial summaries (period totals, category sums, and score breakdowns) are processed by Gemini AI. Passwords, tokens, emails, API keys, and raw transaction descriptions are never sent. Disabling AI never turns off Financial Health Scores, Reports, or Smart Alerts.
          </p>
        </div>
      </SettingsCard>

      {/* Backend-Enforced AI Permissions */}
      <SettingsCard
        title="AI Permissions"
        description="Saved immediately and enforced on every backend Gemini AI request."
      >
        {permsError && (
          <div className="st-inline-error" role="alert">
            <span>{permsError}</span>
            <button type="button" className="st-btn-secondary" onClick={loadPermissions}>
              <RefreshCw size={13} />
              <span>Retry</span>
            </button>
          </div>
        )}

        {loadingPerms && !aiPerms ? (
          <div className="st-skeleton-stack">
            <div className="st-skeleton-row" />
            <div className="st-skeleton-row" />
          </div>
        ) : aiPerms ? (
          PERM_ITEMS.map((item) => (
            <SettingsRow
              key={item.key}
              icon={item.icon}
              title={item.title}
              description={item.desc}
              control={
                <SettingsSwitch
                  label={item.title}
                  checked={aiPerms[item.key]}
                  disabled={Boolean(busyPermKey)}
                  onChange={() => handleTogglePerm(item.key)}
                />
              }
            />
          ))
        ) : null}
      </SettingsCard>

      {/* Safety Boundaries */}
      <SettingsCard
        title="Approval & Safety Guardrails"
        description="Mandatory backend restrictions that protect your financial records."
      >
        <div className="st-policy-grid">
          <div className="st-policy-box">
            <div className="st-policy-title">
              <ShieldAlert size={14} aria-hidden="true" />
              <span>Always Require Approval Popup</span>
            </div>
            <ul className="st-policy-list">
              {CONFIRM_AI_ITEMS.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="st-policy-box is-blocked">
            <div className="st-policy-title">
              <Lock size={14} aria-hidden="true" />
              <span>Permanently Blocked</span>
            </div>
            <ul className="st-policy-list">
              {BLOCKED_AI_ITEMS.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </SettingsCard>
    </div>
  );
}
