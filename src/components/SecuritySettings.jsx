import React, { useCallback, useEffect, useState } from 'react';
import {
  KeyRound,
  ShieldCheck,
  MonitorSmartphone,
  History,
  Bell,
  Bot,
  LogOut,
  X,
  Lock,
  Copy,
  Check,
  Trash2,
  RefreshCw
} from 'lucide-react';
import { authService } from '../services/authService';
import { securityService } from '../services/securityService';
import { useSecurityNotifications } from '../context/SecurityNotificationContext';
import ModalPortal from './ModalPortal';

const PERM_LABELS = [
  { key: 'allowReadAnalysis', title: 'Income & Expense Analysis', desc: 'Allow Gemini AI to analyze recorded transactions.' },
  { key: 'allowBudgetSuggestions', title: 'Budget Recommendations', desc: 'Allow Gemini AI to suggest monthly 50/30/20 budgets.' },
  { key: 'allowGoalAnalysis', title: 'Goal Progress Analysis', desc: 'Allow Gemini AI to review savings goal progress.' },
  { key: 'allowReportGeneration', title: 'Financial Report Insights', desc: 'Allow Gemini AI to explain authorized reports.' }
];

const NOTIF_LABELS = [
  { key: 'loginAlerts', title: 'Login & New Device Alerts', desc: 'Notify on new device sign-ins and failed attempts.' },
  { key: 'securityChanges', title: 'Password & 2FA Changes', desc: 'Notify when security credentials or 2FA change.' },
  { key: 'aiActionAlerts', title: 'AI Permission & Approval Alerts', desc: 'Notify on AI approvals, blocks, and permission updates.' },
  { key: 'sessionAlerts', title: 'Session Revocation Alerts', desc: 'Notify when sessions expire or are signed out.' }
];

const BLOCKED_AI_ITEMS = [
  'Access other users’ financial records',
  'Read passwords, session tokens, or API keys',
  'Modify authentication or disable security protections',
  'Execute system commands or unrestricted database queries',
  'Transfer money automatically'
];

const CONFIRM_AI_ITEMS = [
  'Create, edit, or delete transactions',
  'Apply or replace monthly budgets',
  'Modify financial goals'
];

function formatDateTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return String(iso);
  }
}

function formatBackendError(err, fallback) {
  const msg = err?.message || fallback;
  if (typeof msg === 'string' && msg.toLowerCase().includes('route not found')) {
    return `${msg}. Restart the local backend server or redeploy the updated backend on Render to load Phase 2 security routes.`;
  }
  return msg;
}

function ErrorWithRetry({ message, onRetry, retryLabel = 'Retry' }) {
  if (!message) return null;
  return (
    <div className="security-inline-error" style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
      <span>{message}</span>
      {onRetry && (
        <button
          type="button"
          className="security-btn-outline"
          onClick={onRetry}
          style={{ alignSelf: 'flex-start', padding: '5px 10px', fontSize: '0.78rem' }}
        >
          <RefreshCw size={13} /> {retryLabel}
        </button>
      )}
    </div>
  );
}

function SecurityModal({ open, title, onClose, maxWidth = '480px', children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <ModalPortal>
      <div
        className="security-modal-overlay"
        role="dialog"
        aria-modal="true"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose?.();
        }}
      >
        <div className="security-modal-card" style={{ maxWidth }}>
          <div className="security-modal-header">
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {title}
            </h3>
            <button type="button" className="security-modal-close" onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>
          </div>
          <div className="security-modal-body">{children}</div>
        </div>
      </div>
    </ModalPortal>
  );
}

export default function SecuritySettings({ onLogout, hideAiRow = false, embedded = false }) {
  const { pushLocalToast, refreshNotifications } = useSecurityNotifications();
  const [activeModal, setActiveModal] = useState(null);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [summaryError, setSummaryError] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyToggleKey, setBusyToggleKey] = useState('');
  const [revokingId, setRevokingId] = useState('');
  const [modalError, setModalError] = useState('');
  const [modalSuccess, setModalSuccess] = useState('');

  // Change Password
  const [curPassword, setCurPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // 2FA Setup / Manage
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [manualKey, setManualKey] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [manage2faPassword, setManage2faPassword] = useState('');
  const [manage2faCode, setManage2faCode] = useState('');
  const [twoFactorMode, setTwoFactorMode] = useState('overview');

  // Sessions & History
  const [sessions, setSessions] = useState([]);
  const [sessionsLoaded, setSessionsLoaded] = useState(false);
  const [historyLogs, setHistoryLogs] = useState([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [loadingList, setLoadingList] = useState(false);

  // Preferences & AI Permissions
  const [notifPrefs, setNotifPrefs] = useState({
    loginAlerts: true,
    securityChanges: true,
    aiActionAlerts: true,
    sessionAlerts: true
  });
  const [notifPrefsLoaded, setNotifPrefsLoaded] = useState(false);
  const [aiPerms, setAiPerms] = useState({
    allowReadAnalysis: true,
    allowBudgetSuggestions: true,
    allowGoalAnalysis: true,
    allowReportGeneration: true
  });
  const [aiPermsLoaded, setAiPermsLoaded] = useState(false);

  const loadAccountSecuritySummary = useCallback(async () => {
    setSummaryError('');
    try {
      const me = await authService.getMe();
      if (me?.user) {
        setTwoFactorEnabled(Boolean(me.user.twoFactorEnabled));
        if (me.user.notificationPreferences) {
          setNotifPrefs(me.user.notificationPreferences);
          setNotifPrefsLoaded(true);
        }
        if (me.user.aiPermissions) {
          setAiPerms(me.user.aiPermissions);
          setAiPermsLoaded(true);
        }
      }
    } catch (err) {
      setSummaryError(formatBackendError(err, 'Failed to load account security status.'));
    }
  }, []);

  useEffect(() => {
    loadAccountSecuritySummary();
  }, [loadAccountSecuritySummary]);

  const closeModal = () => {
    setActiveModal(null);
    setModalError('');
    setModalSuccess('');
    setBusy(false);
    setBusyToggleKey('');
    setRevokingId('');
    setCurPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setTotpCode('');
    setManage2faPassword('');
    setManage2faCode('');
    setCopiedCodes(false);
    setTwoFactorMode('overview');
  };

  const fetchSessions = useCallback(async () => {
    setModalError('');
    setLoadingList(true);
    try {
      const res = await securityService.getSessions();
      setSessions(Array.isArray(res.sessions) ? res.sessions : []);
      setSessionsLoaded(true);
    } catch (err) {
      setSessionsLoaded(false);
      setModalError(formatBackendError(err, 'Could not load active sessions.'));
    } finally {
      setLoadingList(false);
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    setModalError('');
    setLoadingList(true);
    try {
      const res = await securityService.getLoginHistory(30);
      setHistoryLogs(Array.isArray(res.logs) ? res.logs : []);
      setHistoryLoaded(true);
    } catch (err) {
      setHistoryLoaded(false);
      setModalError(formatBackendError(err, 'Could not load login history.'));
    } finally {
      setLoadingList(false);
    }
  }, []);

  const fetchNotifPrefs = useCallback(async () => {
    setModalError('');
    setModalSuccess('');
    setLoadingList(true);
    try {
      const res = await securityService.getNotificationPreferences();
      if (res.preferences) {
        setNotifPrefs(res.preferences);
        setNotifPrefsLoaded(true);
      }
    } catch (err) {
      setNotifPrefsLoaded(false);
      setModalError(formatBackendError(err, 'Could not load notification preferences.'));
    } finally {
      setLoadingList(false);
    }
  }, []);

  const fetchAiPerms = useCallback(async () => {
    setModalError('');
    setModalSuccess('');
    setLoadingList(true);
    try {
      const res = await securityService.getAiPermissions();
      if (res.permissions) {
        setAiPerms(res.permissions);
        setAiPermsLoaded(true);
      }
    } catch (err) {
      setAiPermsLoaded(false);
      setModalError(formatBackendError(err, 'Could not load AI permissions.'));
    } finally {
      setLoadingList(false);
    }
  }, []);

  const openSessionsModal = () => {
    setActiveModal('sessions');
    fetchSessions();
  };

  const openHistoryModal = () => {
    setActiveModal('history');
    fetchHistory();
  };

  const openNotifPrefsModal = () => {
    setActiveModal('notifications');
    fetchNotifPrefs();
  };

  const openAiPermsModal = () => {
    setActiveModal('ai');
    fetchAiPerms();
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setModalError('');
    setModalSuccess('');
    if (newPassword !== confirmPassword) {
      setModalError('New passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await authService.changePassword({ currentPassword: curPassword, newPassword });
      setModalSuccess(res.message || 'Password updated successfully.');
      setCurPassword('');
      setNewPassword('');
      setConfirmPassword('');
      pushLocalToast({
        severity: 'success',
        title: 'Password Changed',
        description: 'Your password was updated and other active sessions were signed out.'
      });
      refreshNotifications();
    } catch (err) {
      setModalError(formatBackendError(err, 'Failed to change password.'));
    } finally {
      setBusy(false);
    }
  };

  const start2FASetup = async () => {
    setBusy(true);
    setModalError('');
    setModalSuccess('');
    try {
      const res = await authService.setup2FA();
      setQrDataUrl(res.qrCodeDataUrl);
      setManualKey(res.manualKey);
      setRecoveryCodes([]);
      setTotpCode('');
      setTwoFactorMode('setup');
    } catch (err) {
      setModalError(formatBackendError(err, 'Failed to start 2FA setup.'));
    } finally {
      setBusy(false);
    }
  };

  const confirmEnable2FA = async (e) => {
    e.preventDefault();
    setBusy(true);
    setModalError('');
    try {
      const res = await authService.enable2FA(totpCode.trim());
      setTwoFactorEnabled(true);
      setRecoveryCodes(res.recoveryCodes || []);
      setTwoFactorMode('codes');
      pushLocalToast({
        severity: 'success',
        title: '2FA Enabled',
        description: 'Optional two-factor authentication is now active. Save your recovery codes.'
      });
      refreshNotifications();
    } catch (err) {
      setModalError(formatBackendError(err, 'Invalid 6-digit code.'));
    } finally {
      setBusy(false);
    }
  };

  const handleDisable2FA = async (e) => {
    e.preventDefault();
    setBusy(true);
    setModalError('');
    try {
      await authService.disable2FA({ currentPassword: manage2faPassword, code: manage2faCode.trim() });
      setTwoFactorEnabled(false);
      setManage2faPassword('');
      setManage2faCode('');
      setTwoFactorMode('overview');
      setModalSuccess('Two-factor authentication has been disabled.');
      pushLocalToast({
        severity: 'warning',
        title: '2FA Disabled',
        description: 'Two-factor authentication was turned off for your account.'
      });
      refreshNotifications();
    } catch (err) {
      setModalError(formatBackendError(err, 'Could not disable 2FA.'));
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerateCodes = async (e) => {
    e.preventDefault();
    setBusy(true);
    setModalError('');
    try {
      const res = await authService.regenerateRecoveryCodes(manage2faPassword);
      setRecoveryCodes(res.recoveryCodes || []);
      setManage2faPassword('');
      setTwoFactorMode('codes');
      pushLocalToast({
        severity: 'info',
        title: 'Recovery Codes Regenerated',
        description: 'Old recovery codes are now invalid.'
      });
      refreshNotifications();
    } catch (err) {
      setModalError(formatBackendError(err, 'Failed to regenerate recovery codes.'));
    } finally {
      setBusy(false);
    }
  };

  const copyRecoveryCodes = async () => {
    try {
      await navigator.clipboard.writeText(recoveryCodes.join('\n'));
      setCopiedCodes(true);
      setTimeout(() => setCopiedCodes(false), 2000);
    } catch {
      setModalError('Clipboard access denied. Please copy the codes manually.');
    }
  };

  const handleRevokeSession = async (id) => {
    if (revokingId) return;
    setRevokingId(id);
    setModalError('');
    try {
      const res = await securityService.revokeSession(id);
      if (res.revokedCurrent) {
        closeModal();
        onLogout?.();
        return;
      }
      setSessions((prev) => prev.filter((s) => s.id !== id));
      pushLocalToast({
        severity: 'success',
        title: 'Session Revoked',
        description: 'The selected device session was signed out immediately.'
      });
      refreshNotifications();
    } catch (err) {
      setModalError(formatBackendError(err, 'Failed to revoke session.'));
    } finally {
      setRevokingId('');
    }
  };

  const toggleNotifPref = async (key) => {
    if (busyToggleKey) return;
    const prev = notifPrefs;
    const next = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(next);
    setBusyToggleKey(key);
    setModalError('');
    setModalSuccess('');
    try {
      const res = await securityService.updateNotificationPreferences({ [key]: next[key] });
      if (res.preferences) setNotifPrefs(res.preferences);
      setModalSuccess('Notification preference saved.');
      pushLocalToast({
        severity: 'success',
        title: 'Notification Preference Saved',
        description: 'Your security alert preferences were updated. Critical alerts remain active.'
      });
    } catch (err) {
      setNotifPrefs(prev);
      const msg = formatBackendError(err, 'Could not save preference.');
      setModalError(msg);
      pushLocalToast({
        severity: 'warning',
        title: 'Preference Not Saved',
        description: 'Could not save changes. Previous setting was restored.'
      });
    } finally {
      setBusyToggleKey('');
    }
  };

  const toggleAiPerm = async (key) => {
    if (busyToggleKey) return;
    const prev = aiPerms;
    const next = { ...aiPerms, [key]: !aiPerms[key] };
    setAiPerms(next);
    setBusyToggleKey(key);
    setModalError('');
    setModalSuccess('');
    try {
      const res = await securityService.updateAiPermissions({ [key]: next[key] });
      if (res.permissions) setAiPerms(res.permissions);
      setModalSuccess('AI permission saved and enforced on the backend.');
      pushLocalToast({
        severity: 'success',
        title: 'AI Permissions Updated',
        description: 'Your Gemini AI advisor permissions were saved and enforced.'
      });
      refreshNotifications();
    } catch (err) {
      setAiPerms(prev);
      const msg = formatBackendError(err, 'Could not save AI permission.');
      setModalError(msg);
      pushLocalToast({
        severity: 'warning',
        title: 'Permission Not Saved',
        description: 'Could not save changes. Previous setting was restored.'
      });
    } finally {
      setBusyToggleKey('');
    }
  };

  const handleLogoutAllDevices = async () => {
    setBusy(true);
    setModalError('');
    try {
      await authService.logoutAll();
      closeModal();
      onLogout?.();
    } catch (err) {
      setModalError(formatBackendError(err, 'Failed to sign out all devices.'));
      setBusy(false);
    }
  };

  const rows = [
    {
      id: 'password',
      icon: KeyRound,
      title: 'Change Password',
      desc: 'Update your account password and sign out other sessions.',
      actionLabel: 'Change',
      onClick: () => setActiveModal('password')
    },
    {
      id: '2fa',
      icon: ShieldCheck,
      title: 'Two-Factor Authentication — Optional',
      desc: 'Protect your login with Google or Microsoft Authenticator.',
      badge: twoFactorEnabled ? 'Enabled' : 'Disabled',
      badgeClass: twoFactorEnabled ? 'is-enabled' : 'is-disabled',
      actionLabel: twoFactorEnabled ? 'Manage' : 'Set up',
      onClick: () => {
        setModalError('');
        setModalSuccess('');
        setTwoFactorMode('overview');
        setActiveModal('2fa');
      }
    },
    {
      id: 'sessions',
      icon: MonitorSmartphone,
      title: 'Active Sessions',
      desc: 'Review signed-in devices and revoke unfamiliar sessions.',
      actionLabel: 'View',
      onClick: openSessionsModal
    },
    {
      id: 'history',
      icon: History,
      title: 'Login History',
      desc: 'View recent sign-in attempts and security audit events.',
      actionLabel: 'View',
      onClick: openHistoryModal
    },
    {
      id: 'notifications',
      icon: Bell,
      title: 'Security Notifications',
      desc: 'Choose optional security popup preferences.',
      actionLabel: 'Manage',
      onClick: openNotifPrefsModal
    },
    {
      id: 'ai',
      icon: Bot,
      title: 'AI Permissions',
      desc: 'Control read-only Gemini AI analysis permissions.',
      actionLabel: 'Manage',
      onClick: openAiPermsModal
    },
    {
      id: 'logout-all',
      icon: LogOut,
      title: 'Logout All Devices',
      desc: 'Immediately invalidate every active session everywhere.',
      actionLabel: 'Sign out all',
      danger: true,
      onClick: () => {
        setModalError('');
        setActiveModal('logout-all');
      }
    }
  ];

  const visibleRows = hideAiRow ? rows.filter((r) => r.id !== 'ai') : rows;

  return (
    <section className={embedded ? 'st-card' : 'glass glass-card settings-security-card'} style={embedded ? undefined : { padding: '20px 24px' }}>
      {embedded ? (
        <header className="st-card-header">
          <div style={{ minWidth: 0 }}>
            <h3 className="st-card-title">Account Security</h3>
            <p className="st-card-desc">Protect your credentials, optional 2FA, and signed-in device sessions.</p>
          </div>
        </header>
      ) : (
        <h3 style={{ margin: '0 0 14px 0', fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>
          Security
        </h3>
      )}

      <div className={embedded ? 'st-card-body' : undefined}>
      {summaryError && (
        <ErrorWithRetry message={summaryError} onRetry={loadAccountSecuritySummary} />
      )}

      <div className={embedded ? 'st-security-rows-embedded' : 'security-rows-list'}>
        {visibleRows.map((row) => {
          const Icon = row.icon;
          return (
            <div key={row.id} className="security-setting-row">
              <div className="security-row-left">
                <div className={`security-row-icon ${row.danger ? 'is-danger' : ''}`}>
                  <Icon size={16} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="security-row-title-wrap">
                    <span className="security-row-title">{row.title}</span>
                    {row.badge && (
                      <span className={`security-status-pill ${row.badgeClass}`}>
                        {row.badge}
                      </span>
                    )}
                  </div>
                  <p className="security-row-desc">{row.desc}</p>
                </div>
              </div>
              <button
                type="button"
                className={row.danger ? 'security-btn-danger-outline' : 'security-btn-outline'}
                onClick={row.onClick}
              >
                {row.actionLabel}
              </button>
            </div>
          );
        })}
      </div>
      </div>

      {/* Change Password Modal */}
      <SecurityModal open={activeModal === 'password'} title="Change Password" onClose={closeModal}>
        <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <label className="security-field">
            <span>Current Password</span>
            <input
              type="password"
              value={curPassword}
              onChange={(e) => setCurPassword(e.target.value)}
              required
              disabled={busy}
              autoComplete="current-password"
            />
          </label>
          <label className="security-field">
            <span>New Password</span>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={6}
              required
              disabled={busy}
              autoComplete="new-password"
            />
          </label>
          <label className="security-field">
            <span>Confirm New Password</span>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={6}
              required
              disabled={busy}
              autoComplete="new-password"
            />
          </label>
          {modalError && <div className="security-inline-error">{modalError}</div>}
          {modalSuccess && <div className="security-inline-success">{modalSuccess}</div>}
          <div className="security-modal-inline-actions">
            <button type="button" className="security-btn-secondary" onClick={closeModal} disabled={busy}>Cancel</button>
            <button type="submit" className="security-btn-primary" disabled={busy}>
              {busy ? 'Saving...' : 'Update Password'}
            </button>
          </div>
        </form>
      </SecurityModal>

      {/* Optional 2FA Modal */}
      <SecurityModal
        open={activeModal === '2fa'}
        title="Two-Factor Authentication (Optional)"
        onClose={closeModal}
        maxWidth="500px"
      >
        {modalError && <div className="security-inline-error" style={{ marginBottom: '12px' }}>{modalError}</div>}
        {modalSuccess && <div className="security-inline-success" style={{ marginBottom: '12px' }}>{modalSuccess}</div>}

        {twoFactorMode === 'overview' && !twoFactorEnabled && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Two-factor authentication is <strong>disabled</strong> by default and completely optional. When enabled, you’ll enter a 6-digit code from Google Authenticator, Microsoft Authenticator, or any compatible TOTP app at sign-in.
            </p>
            <div className="security-modal-inline-actions">
              <button type="button" className="security-btn-secondary" onClick={closeModal}>Close</button>
              <button type="button" className="security-btn-primary" onClick={start2FASetup} disabled={busy}>
                {busy ? 'Preparing...' : 'Enable 2FA'}
              </button>
            </div>
          </div>
        )}

        {twoFactorMode === 'overview' && twoFactorEnabled && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="security-info-callout">
              Two-factor authentication is currently <strong>Enabled</strong>. Your TOTP secret is encrypted in MongoDB.
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="security-btn-outline"
                onClick={() => {
                  setModalError('');
                  setManage2faPassword('');
                  setTwoFactorMode('regen');
                }}
              >
                <RefreshCw size={14} /> Regenerate Codes
              </button>
              <button
                type="button"
                className="security-btn-danger-outline"
                onClick={() => {
                  setModalError('');
                  setManage2faPassword('');
                  setManage2faCode('');
                  setTwoFactorMode('disable');
                }}
              >
                Disable 2FA
              </button>
            </div>
          </div>
        )}

        {twoFactorMode === 'setup' && (
          <form onSubmit={confirmEnable2FA} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              1. Scan this QR code with your authenticator app, or enter the setup key manually.
            </p>
            {qrDataUrl && (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '12px', background: '#FFFFFF', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                <img src={qrDataUrl} alt="2FA QR Code" style={{ width: '180px', height: '180px' }} />
              </div>
            )}
            <div className="security-key-box">
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Manual key</span>
              <code style={{ fontSize: '0.82rem', color: 'var(--gold-text)', wordBreak: 'break-all' }}>{manualKey}</code>
            </div>
            <label className="security-field">
              <span>2. Enter 6-digit verification code</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                disabled={busy}
                required
              />
            </label>
            <div className="security-modal-inline-actions">
              <button type="button" className="security-btn-secondary" onClick={closeModal} disabled={busy}>Cancel</button>
              <button type="submit" className="security-btn-primary" disabled={busy || totpCode.length !== 6}>
                {busy ? 'Verifying...' : 'Verify & Enable'}
              </button>
            </div>
          </form>
        )}

        {twoFactorMode === 'codes' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Store these <strong>single-use recovery codes</strong> somewhere safe. Each code can sign you in once if you lose access to your authenticator app.
            </p>
            <div className="security-recovery-grid">
              {recoveryCodes.map((code) => (
                <code key={code} className="security-recovery-chip">{code}</code>
              ))}
            </div>
            <div className="security-modal-inline-actions">
              <button type="button" className="security-btn-outline" onClick={copyRecoveryCodes}>
                {copiedCodes ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedCodes ? 'Copied' : 'Copy Codes'}</span>
              </button>
              <button type="button" className="security-btn-primary" onClick={closeModal}>Done</button>
            </div>
          </div>
        )}

        {twoFactorMode === 'disable' && (
          <form onSubmit={handleDisable2FA} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Confirm your current password and a valid authenticator or recovery code to disable 2FA.
            </p>
            <label className="security-field">
              <span>Current Password</span>
              <input type="password" value={manage2faPassword} onChange={(e) => setManage2faPassword(e.target.value)} disabled={busy} required />
            </label>
            <label className="security-field">
              <span>6-digit Code or Recovery Code</span>
              <input type="text" value={manage2faCode} onChange={(e) => setManage2faCode(e.target.value)} disabled={busy} required />
            </label>
            <div className="security-modal-inline-actions">
              <button type="button" className="security-btn-secondary" onClick={() => setTwoFactorMode('overview')} disabled={busy}>Back</button>
              <button type="submit" className="security-btn-danger" disabled={busy}>
                {busy ? 'Disabling...' : 'Disable 2FA'}
              </button>
            </div>
          </form>
        )}

        {twoFactorMode === 'regen' && (
          <form onSubmit={handleRegenerateCodes} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Confirm your current password to invalidate old recovery codes and generate 8 new ones.
            </p>
            <label className="security-field">
              <span>Current Password</span>
              <input type="password" value={manage2faPassword} onChange={(e) => setManage2faPassword(e.target.value)} disabled={busy} required />
            </label>
            <div className="security-modal-inline-actions">
              <button type="button" className="security-btn-secondary" onClick={() => setTwoFactorMode('overview')} disabled={busy}>Back</button>
              <button type="submit" className="security-btn-primary" disabled={busy}>
                {busy ? 'Generating...' : 'Regenerate'}
              </button>
            </div>
          </form>
        )}
      </SecurityModal>

      {/* Active Sessions Modal */}
      <SecurityModal open={activeModal === 'sessions'} title="Active Sessions" onClose={closeModal} maxWidth="540px">
        <ErrorWithRetry message={modalError} onRetry={fetchSessions} />
        {loadingList ? (
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', margin: 0 }}>Loading active sessions...</p>
        ) : !modalError && sessionsLoaded && sessions.length === 0 ? (
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', margin: 0 }}>No active sessions found.</p>
        ) : !modalError && sessions.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '340px', overflowY: 'auto' }}>
            {sessions.map((s) => {
              const isCurrentSession = Boolean(s.isCurrent ?? s.current);
              return (
                <div key={s.id} className="security-list-card">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                        {s.browser} · {s.os}
                      </strong>
                      <span className="security-status-pill is-neutral">{s.deviceType}</span>
                      {isCurrentSession && <span className="security-status-pill is-enabled">Current</span>}
                    </div>
                    <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
                      Signed in: {formatDateTime(s.createdAt)} · Last active: {formatDateTime(s.lastActiveAt)}
                    </div>
                  </div>
                  {!isCurrentSession && (
                    <button
                      type="button"
                      className="security-btn-danger-outline"
                      disabled={revokingId === s.id}
                      onClick={() => handleRevokeSession(s.id)}
                    >
                      <Trash2 size={13} /> {revokingId === s.id ? 'Revoking...' : 'Revoke'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : null}
      </SecurityModal>

      {/* Login History Modal */}
      <SecurityModal open={activeModal === 'history'} title="Login & Security History" onClose={closeModal} maxWidth="580px">
        <ErrorWithRetry message={modalError} onRetry={fetchHistory} />
        {loadingList ? (
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', margin: 0 }}>Loading security history...</p>
        ) : !modalError && historyLoaded && historyLogs.length === 0 ? (
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', margin: 0 }}>No security events recorded yet.</p>
        ) : !modalError && historyLogs.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '360px', overflowY: 'auto' }}>
            {historyLogs.map((log) => (
              <div key={log.id} className="security-list-card" style={{ alignItems: 'flex-start' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.84rem', color: 'var(--text-primary)' }}>
                      {String(log.eventType || '').replace(/_/g, ' ')}
                    </strong>
                    <span className={`security-status-pill ${log.result === 'success' ? 'is-enabled' : log.result === 'pending' ? 'is-neutral' : 'is-disabled'}`}>
                      {log.result}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
                    {log.message}
                  </div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {formatDateTime(log.createdAt)} {log.deviceInfo ? `· ${log.deviceInfo}` : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </SecurityModal>

      {/* Security Notification Preferences Modal */}
      <SecurityModal open={activeModal === 'notifications'} title="Security Notification Preferences" onClose={closeModal}>
        <p style={{ margin: '0 0 12px 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
          Critical security alerts and backend protections cannot be disabled.
        </p>
        <ErrorWithRetry message={modalError} onRetry={fetchNotifPrefs} />
        {modalSuccess && <div className="security-inline-success" style={{ marginBottom: '10px' }}>{modalSuccess}</div>}
        {loadingList && !notifPrefsLoaded ? (
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', margin: 0 }}>Loading preferences...</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {NOTIF_LABELS.map((item) => (
              <div key={item.key} className="security-toggle-row">
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>{item.title}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{item.desc}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(notifPrefs[item.key])}
                  disabled={Boolean(busyToggleKey) || loadingList}
                  className={`security-switch ${notifPrefs[item.key] ? 'is-on' : ''}`}
                  style={{ opacity: busyToggleKey === item.key ? 0.6 : 1 }}
                  onClick={() => toggleNotifPref(item.key)}
                >
                  <span />
                </button>
              </div>
            ))}
          </div>
        )}
      </SecurityModal>

      {/* AI Permissions Modal */}
      <SecurityModal open={activeModal === 'ai'} title="Gemini AI Permissions" onClose={closeModal} maxWidth="540px">
        <ErrorWithRetry message={modalError} onRetry={fetchAiPerms} />
        {modalSuccess && <div className="security-inline-success" style={{ marginBottom: '10px' }}>{modalSuccess}</div>}
        {loadingList && !aiPermsLoaded ? (
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', margin: 0 }}>Loading AI permissions...</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {PERM_LABELS.map((item) => (
              <div key={item.key} className="security-toggle-row">
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>{item.title}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{item.desc}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(aiPerms[item.key])}
                  disabled={Boolean(busyToggleKey) || loadingList}
                  className={`security-switch ${aiPerms[item.key] ? 'is-on' : ''}`}
                  style={{ opacity: busyToggleKey === item.key ? 0.6 : 1 }}
                  onClick={() => toggleAiPerm(item.key)}
                >
                  <span />
                </button>
              </div>
            ))}

            <div className="security-policy-box">
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--gold-text)', marginBottom: '6px' }}>
                Always Require Explicit Approval Popup
              </div>
              <ul className="security-policy-list">
                {CONFIRM_AI_ITEMS.map((i) => <li key={i}>{i}</li>)}
              </ul>
            </div>

            <div className="security-policy-box is-blocked">
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--error)', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <Lock size={13} /> Permanently Blocked (Cannot Be Enabled)
              </div>
              <ul className="security-policy-list">
                {BLOCKED_AI_ITEMS.map((i) => <li key={i}>{i}</li>)}
              </ul>
            </div>
          </div>
        )}
      </SecurityModal>

      {/* Logout All Devices Confirmation Modal */}
      <SecurityModal open={activeModal === 'logout-all'} title="Logout All Devices" onClose={closeModal} maxWidth="420px">
        <p style={{ margin: '0 0 16px 0', fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          This will immediately revoke every active session for your account, including this device. You will need to sign in again.
        </p>
        {modalError && <div className="security-inline-error" style={{ marginBottom: '12px' }}>{modalError}</div>}
        <div className="security-modal-inline-actions">
          <button type="button" className="security-btn-secondary" onClick={closeModal} disabled={busy}>Cancel</button>
          <button type="button" className="security-btn-danger" onClick={handleLogoutAllDevices} disabled={busy}>
            {busy ? 'Signing out...' : 'Logout All Devices'}
          </button>
        </div>
      </SecurityModal>
    </section>
  );
}

