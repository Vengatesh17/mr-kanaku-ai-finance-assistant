import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  ChevronRight,
  Lock,
  Palette,
  Settings2,
  Shield,
  Sparkles
} from 'lucide-react';
import { settingsService } from '../services/settingsService';
import { useSecurityNotifications } from '../context/SecurityNotificationContext';
import ModalPortal from '../components/ModalPortal';
import SecuritySettings from '../components/SecuritySettings';
import GeneralSettings from '../components/settings/GeneralSettings';
import AppearanceSettings from '../components/settings/AppearanceSettings';
import NotificationsSettings from '../components/settings/NotificationsSettings';
import AiPreferencesSettings from '../components/settings/AiPreferencesSettings';
import PrivacyDataSettings from '../components/settings/PrivacyDataSettings';
import { SettingsSaveBar } from '../components/settings/SettingsUI';

const CATEGORIES = [
  {
    id: 'general',
    label: 'General',
    subtitle: 'Currency and preferences',
    description: 'Manage your account identity, display defaults, and timezone.',
    icon: Settings2
  },
  {
    id: 'appearance',
    label: 'Appearance',
    subtitle: 'Themes and display',
    description: 'Switch between Dark, Light, and System themes anytime.',
    icon: Palette
  },
  {
    id: 'security',
    label: 'Security',
    subtitle: 'Password, 2FA and sessions',
    description: 'Protect your account credentials, 2FA, and active devices.',
    icon: Shield
  },
  {
    id: 'notifications',
    label: 'Notifications',
    subtitle: 'Alerts, reminders and quiet hours',
    description: 'Control financial alerts, thresholds, reminders, and quiet hours.',
    icon: Bell
  },
  {
    id: 'ai',
    label: 'AI Preferences',
    subtitle: 'AI analysis and permissions',
    description: 'Manage Gemini AI analysis modes and backend-enforced permissions.',
    icon: Sparkles
  },
  {
    id: 'privacy',
    label: 'Privacy & Data',
    subtitle: 'Privacy and data controls',
    description: 'Review data protection guarantees and export your financial records.',
    icon: Lock
  }
];

const VALID_IDS = new Set(CATEGORIES.map((c) => c.id));

function toNullableNumber(val) {
  if (val === '' || val === null || val === undefined) return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function buildPayload(prefs) {
  if (!prefs) return null;
  return {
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
    budgetWarningPct: Number(prefs.budgetWarningPct ?? 80),
    lowBalanceThreshold: toNullableNumber(prefs.lowBalanceThreshold),
    savingsTargetPct: Number(prefs.savingsTargetPct ?? 20),
    unusualSpendingThresholdPct: Number(prefs.unusualSpendingThresholdPct ?? 50),
    unusualSpendingMinDiff: Number(prefs.unusualSpendingMinDiff ?? 1000),
    healthDeclineThreshold: Number(prefs.healthDeclineThreshold ?? 10),
    goalReminderDays: Number(prefs.goalReminderDays ?? 7),
    incomeReminderSchedule: {
      enabled: Boolean(prefs.incomeReminderSchedule?.enabled),
      expectedDay: toNullableNumber(prefs.incomeReminderSchedule?.expectedDay),
      expectedAmount: toNullableNumber(prefs.incomeReminderSchedule?.expectedAmount),
      frequency: prefs.incomeReminderSchedule?.frequency || 'monthly',
      graceDays: Number(prefs.incomeReminderSchedule?.graceDays ?? 2),
      label: (prefs.incomeReminderSchedule?.label || 'Expected Income').trim() || 'Expected Income'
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
}

function useIsMobile() {
  const getMatch = () =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false;
  const [isMobile, setIsMobile] = useState(getMatch);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else mq.addListener(onChange);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', onChange);
      else mq.removeListener(onChange);
    };
  }, []);

  return isMobile;
}

export default function Settings({ onLogout }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const isMobile = useIsMobile();
  const { pushLocalToast } = useSecurityNotifications();

  const rawSection = searchParams.get('section');
  const selectedId = rawSection && VALID_IDS.has(rawSection) ? rawSection : null;
  // On mobile, no ?section= shows the 6-card landing page.
  // On tablet/desktop, no ?section= defaults to "general".
  const activeId = selectedId || (isMobile ? null : 'general');
  const activeCategory = CATEGORIES.find((c) => c.id === activeId) || null;

  // Shared backend-synced preferences (General timezone, Notifications, AI analysis)
  const [prefs, setPrefs] = useState(null);
  const [savedPrefs, setSavedPrefs] = useState(null);
  const [mandatorySecurity, setMandatorySecurity] = useState([]);
  const [loadingPrefs, setLoadingPrefs] = useState(true);
  const [saving, setSaving] = useState(false);
  const [prefsError, setPrefsError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  // Unsaved-changes navigation confirmation
  const [pendingNavTarget, setPendingNavTarget] = useState(undefined); // undefined = closed, null = mobile landing, string = section id

  const loadSettings = useCallback(async () => {
    setLoadingPrefs(true);
    setPrefsError('');
    try {
      const res = await settingsService.getNotificationSettings();
      setPrefs(res.preferences);
      setSavedPrefs(res.preferences);
      setMandatorySecurity(res.mandatorySecurity || []);
    } catch (err) {
      setPrefsError(err?.message || 'Unable to load settings preferences.');
    } finally {
      setLoadingPrefs(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const dirty = useMemo(() => {
    if (!prefs || !savedPrefs) return false;
    return JSON.stringify(buildPayload(prefs)) !== JSON.stringify(buildPayload(savedPrefs));
  }, [prefs, savedPrefs]);

  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const updateField = useCallback((key, value) => {
    setPrefs((prev) => (prev ? { ...prev, [key]: value } : prev));
    setStatusMessage('');
    setPrefsError('');
  }, []);

  const updateNested = useCallback((section, key, value) => {
    setPrefs((prev) =>
      prev
        ? {
            ...prev,
            [section]: {
              ...(prev[section] || {}),
              [key]: value
            }
          }
        : prev
    );
    setStatusMessage('');
    setPrefsError('');
  }, []);

  const navigateToSection = useCallback(
    (targetId) => {
      if (targetId === null) {
        setSearchParams({}, { replace: false });
      } else {
        setSearchParams({ section: targetId }, { replace: false });
      }
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [setSearchParams]
  );

  const requestSectionChange = useCallback(
    (targetId) => {
      if (targetId === activeId) return;
      if (dirty) {
        setPendingNavTarget(targetId);
        return;
      }
      navigateToSection(targetId);
    },
    [activeId, dirty, navigateToSection]
  );

  const handleSave = async () => {
    if (!prefs || saving) return false;
    const payload = buildPayload(prefs);

    if (payload.lowBalanceAlerts && payload.lowBalanceThreshold === null) {
      setPrefsError('Enter a low balance threshold before enabling Low Recorded Balance alerts.');
      return false;
    }
    if (payload.incomeReminderSchedule.enabled && !payload.incomeReminderSchedule.expectedDay) {
      setPrefsError('Select an expected income day (1–31) before enabling Income Reminders.');
      return false;
    }

    setSaving(true);
    setPrefsError('');
    setStatusMessage('');
    try {
      const res = await settingsService.updateNotificationSettings(payload);
      setPrefs(res.preferences);
      setSavedPrefs(res.preferences);
      setStatusMessage('All changes saved');
      pushLocalToast({
        severity: 'success',
        title: 'Settings Saved',
        description: 'Your preferences were updated and saved securely.'
      });
      setTimeout(() => setStatusMessage(''), 3500);
      return true;
    } catch (err) {
      setPrefsError(err?.message || 'Failed to save changes.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    if (savedPrefs) {
      setPrefs(savedPrefs);
    }
    setPrefsError('');
    setStatusMessage('');
  };

  const handleResetNotifications = async () => {
    setSaving(true);
    setPrefsError('');
    setStatusMessage('');
    try {
      const res = await settingsService.resetNotificationSettings();
      setPrefs(res.preferences);
      setSavedPrefs(res.preferences);
      setStatusMessage('Financial preferences reset to defaults');
      pushLocalToast({
        severity: 'info',
        title: 'Preferences Reset',
        description: 'Financial alert defaults restored. Security settings were not changed.'
      });
      setTimeout(() => setStatusMessage(''), 3500);
    } catch (err) {
      setPrefsError(err?.message || 'Failed to reset preferences.');
    } finally {
      setSaving(false);
    }
  };

  const renderCategoryContent = () => {
    switch (activeId) {
      case 'general':
        return (
          <GeneralSettings
            prefs={prefs}
            onUpdateField={updateField}
          />
        );
      case 'appearance':
        return <AppearanceSettings />;
      case 'security':
        return <SecuritySettings onLogout={onLogout} hideAiRow embedded />;
      case 'notifications':
        return (
          <NotificationsSettings
            prefs={prefs}
            mandatorySecurity={mandatorySecurity}
            loading={loadingPrefs}
            saving={saving}
            error={prefsError}
            onRetry={loadSettings}
            onUpdateField={updateField}
            onUpdateNested={updateNested}
            onReset={handleResetNotifications}
          />
        );
      case 'ai':
        return (
          <AiPreferencesSettings
            prefs={prefs}
            loadingPrefs={loadingPrefs}
            onUpdateNested={updateNested}
          />
        );
      case 'privacy':
        return <PrivacyDataSettings />;
      default:
        return null;
    }
  };

  return (
    <div className="container page-container st-page animate-fade-in">
      {/* Mobile Landing View (6 Banking-Style Category Cards) */}
      {isMobile && !activeCategory ? (
        <div className="st-mobile-landing">
          <header className="st-page-header">
            <h2 className="st-page-title">Settings</h2>
            <p className="st-page-sub">Manage your account, appearance, security, and alerts.</p>
          </header>

          <nav className="st-mobile-grid" aria-label="Settings categories">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <button
                  key={cat.id}
                  type="button"
                  className="st-mobile-card"
                  onClick={() => requestSectionChange(cat.id)}
                >
                  <span className="st-mobile-card-icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <span className="st-mobile-card-copy">
                    <span className="st-mobile-card-title">{cat.label}</span>
                    <span className="st-mobile-card-sub">{cat.subtitle}</span>
                  </span>
                  <ChevronRight size={18} className="st-mobile-card-chevron" aria-hidden="true" />
                </button>
              );
            })}
          </nav>
        </div>
      ) : (
        <div className="st-shell">
          {/* Desktop Sticky Secondary Navigation / Tablet Horizontal Pill Bar */}
          {!isMobile && (
            <aside className="st-nav-pane" aria-label="Settings navigation">
              <div className="st-nav-heading">Settings</div>
              <nav className="st-nav-list">
                {CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const isActive = cat.id === activeId;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      className={`st-nav-item ${isActive ? 'is-active' : ''}`}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => requestSectionChange(cat.id)}
                    >
                      <Icon size={17} aria-hidden="true" />
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </nav>
            </aside>
          )}

          {/* Main Settings Content Pane */}
          <main className="st-content-pane">
            {isMobile && activeCategory ? (
              <header className="st-mobile-detail-header">
                <button
                  type="button"
                  className="st-back-btn"
                  aria-label="Back to All Settings"
                  onClick={() => requestSectionChange(null)}
                >
                  <ArrowLeft size={19} />
                  <span>All Settings</span>
                </button>
                <div className="st-mobile-detail-heading">
                  <h2 className="st-section-title">{activeCategory.label}</h2>
                  <p className="st-section-desc">{activeCategory.description}</p>
                </div>
              </header>
            ) : activeCategory ? (
              <header className="st-section-header">
                <h2 className="st-section-title">{activeCategory.label}</h2>
                <p className="st-section-desc">{activeCategory.description}</p>
              </header>
            ) : null}

            {activeId !== 'notifications' && prefsError && (
              <div className="st-inline-error" role="alert" style={{ marginBottom: '14px' }}>
                <span>{prefsError}</span>
              </div>
            )}

            {renderCategoryContent()}

            <SettingsSaveBar
              dirty={dirty}
              saving={saving}
              onSave={handleSave}
              onDiscard={handleDiscard}
              statusMessage={statusMessage}
            />
          </main>
        </div>
      )}

      {/* Unsaved Changes Confirmation Modal */}
      {pendingNavTarget !== undefined && (
        <ModalPortal>
          <div
            className="security-modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="unsaved-nav-title"
            onClick={() => setPendingNavTarget(undefined)}
          >
            <div className="security-modal-card" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
              <div className="security-modal-header">
                <h3 id="unsaved-nav-title" style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Unsaved Changes
                </h3>
              </div>
              <div className="security-modal-body">
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  You have unsaved changes. Save them before switching sections, or discard them to continue.
                </p>
              </div>
              <div className="security-modal-footer st-modal-actions-wrap">
                <button
                  type="button"
                  className="st-btn-secondary"
                  disabled={saving}
                  onClick={() => setPendingNavTarget(undefined)}
                >
                  Stay
                </button>
                <button
                  type="button"
                  className="st-btn-danger-outline"
                  disabled={saving}
                  onClick={() => {
                    const target = pendingNavTarget;
                    handleDiscard();
                    setPendingNavTarget(undefined);
                    navigateToSection(target);
                  }}
                >
                  Discard
                </button>
                <button
                  type="button"
                  className="st-btn-primary"
                  disabled={saving}
                  onClick={async () => {
                    const target = pendingNavTarget;
                    const ok = await handleSave();
                    if (ok) {
                      setPendingNavTarget(undefined);
                      navigateToSection(target);
                    } else {
                      setPendingNavTarget(undefined);
                    }
                  }}
                >
                  {saving ? 'Saving…' : 'Save & Leave'}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
