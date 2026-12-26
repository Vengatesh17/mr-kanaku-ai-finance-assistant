import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ShieldAlert, ShieldCheck, AlertTriangle, Info, X } from 'lucide-react';
import { securityService } from '../services/securityService';
import AiActionApprovalModal from '../components/AiActionApprovalModal';
import ModalPortal from '../components/ModalPortal';

const SecurityNotificationContext = createContext(null);

const SEVERITY_META = {
  info: { icon: Info, className: 'toast-info', label: 'Security Info' },
  success: { icon: ShieldCheck, className: 'toast-success', label: 'Security Update' },
  warning: { icon: AlertTriangle, className: 'toast-warning', label: 'Security Warning' },
  critical: { icon: ShieldAlert, className: 'toast-critical', label: 'Critical Security Alert' }
};

export function SecurityNotificationProvider({ isAuthenticated, userEmail, children }) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState([]);
  const [criticalAlert, setCriticalAlert] = useState(null);
  const [pendingAiActions, setPendingAiActions] = useState([]);
  const [activeAiAction, setActiveAiAction] = useState(null);

  const seenToastIdsRef = useRef(new Set());
  const dismissedActionIdsRef = useRef(new Set());

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushLocalToast = useCallback(
    ({ id, severity = 'info', title, description, autoDismissMs = 6000 }) => {
      const toastId = id || `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      if (seenToastIdsRef.current.has(toastId)) return;
      seenToastIdsRef.current.add(toastId);

      const toast = { id: toastId, severity, title, description };
      if (severity === 'critical') {
        setCriticalAlert(toast);
        return;
      }

      setToasts((prev) => [toast, ...prev].slice(0, 4));
      if (autoDismissMs > 0) {
        setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== toastId));
        }, autoDismissMs);
      }
    },
    []
  );

  const refreshNotifications = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await securityService.getNotifications(30);
      setNotifications(res.notifications || []);
      setUnreadCount(Number(res.unreadCount || 0));
    } catch {
      // Quietly ignore transient network failures
    }
  }, [isAuthenticated]);

  const checkPendingToasts = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await securityService.getPendingToasts();
      const items = res.notifications || [];
      if (items.length > 0) {
        for (const item of items) {
          pushLocalToast({
            id: item.id,
            severity: item.severity || 'info',
            title: item.title,
            description: item.description,
            autoDismissMs: item.severity === 'critical' ? 0 : 6000
          });
        }
        refreshNotifications();
      }
    } catch {
      // ignore transient errors
    }
  }, [isAuthenticated, pushLocalToast, refreshNotifications]);

  const refreshPendingAiActions = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await securityService.getPendingAiActions();
      const list = res.actions || [];
      setPendingAiActions(list);
      const next = list.find((a) => !dismissedActionIdsRef.current.has(a.actionId));
      if (next && !activeAiAction) {
        setActiveAiAction(next);
      }
    } catch {
      // ignore
    }
  }, [isAuthenticated, activeAiAction]);

  const markAsRead = useCallback(
    async (id, acknowledge = false) => {
      try {
        await securityService.markNotificationRead(id, acknowledge);
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, read: true, acknowledged: acknowledge || n.acknowledged } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // ignore
      }
    },
    []
  );

  const markAllRead = useCallback(async () => {
    try {
      await securityService.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  }, []);

  const acknowledgeCritical = useCallback(async () => {
    if (!criticalAlert) return;
    const id = criticalAlert.id;
    setCriticalAlert(null);
    if (id && !String(id).startsWith('local_')) {
      await markAsRead(id, true);
    }
  }, [criticalAlert, markAsRead]);

  const openAiAction = useCallback((action) => {
    dismissedActionIdsRef.current.delete(action.actionId);
    setActiveAiAction(action);
  }, []);

  const handleApproveAiAction = useCallback(
    async (actionId) => {
      const res = await securityService.approveAiAction(actionId);
      setActiveAiAction(null);
      setPendingAiActions((prev) => prev.filter((a) => a.actionId !== actionId));
      pushLocalToast({
        severity: 'success',
        title: 'AI Action Approved',
        description: 'The approved financial change was executed safely.'
      });
      refreshNotifications();
      return res;
    },
    [pushLocalToast, refreshNotifications]
  );

  const handleRejectAiAction = useCallback(
    async (actionId) => {
      await securityService.rejectAiAction(actionId);
      setActiveAiAction(null);
      setPendingAiActions((prev) => prev.filter((a) => a.actionId !== actionId));
      pushLocalToast({
        severity: 'info',
        title: 'AI Action Rejected',
        description: 'No financial records were modified.'
      });
      refreshNotifications();
    },
    [pushLocalToast, refreshNotifications]
  );

  const handleCloseAiAction = useCallback(() => {
    if (activeAiAction?.actionId) {
      dismissedActionIdsRef.current.add(activeAiAction.actionId);
    }
    setActiveAiAction(null);
  }, [activeAiAction]);

  // Reset state on logout / user switch
  useEffect(() => {
    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      setToasts([]);
      setCriticalAlert(null);
      setPendingAiActions([]);
      setActiveAiAction(null);
      seenToastIdsRef.current.clear();
      dismissedActionIdsRef.current.clear();
      return undefined;
    }

    refreshNotifications();
    checkPendingToasts();
    refreshPendingAiActions();

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        checkPendingToasts();
        refreshPendingAiActions();
      }
    }, 45000);

    const onRefreshEvent = () => {
      refreshNotifications();
      checkPendingToasts();
      refreshPendingAiActions();
    };
    window.addEventListener('mr-kanaku-security-refresh', onRefreshEvent);
    window.addEventListener('focus', onRefreshEvent);

    return () => {
      clearInterval(interval);
      window.removeEventListener('mr-kanaku-security-refresh', onRefreshEvent);
      window.removeEventListener('focus', onRefreshEvent);
    };
  }, [isAuthenticated, userEmail, refreshNotifications, checkPendingToasts, refreshPendingAiActions]);

  return (
    <SecurityNotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        pendingAiActions,
        refreshNotifications,
        refreshPendingAiActions,
        markAsRead,
        markAllRead,
        pushLocalToast,
        openAiAction
      }}
    >
      {children}

      {/* Top-right compact security toast stack */}
      {toasts.length > 0 && (
        <ModalPortal lockScroll={false}>
        <div className="security-toast-stack" aria-live="polite" aria-atomic="false">
          {toasts.map((toast) => {
            const meta = SEVERITY_META[toast.severity] || SEVERITY_META.info;
            const Icon = meta.icon;
            return (
              <div key={toast.id} className={`security-toast ${meta.className}`} role="status">
                <div className="security-toast-icon">
                  <Icon size={17} />
                </div>
                <div className="security-toast-content">
                  <div className="security-toast-title">{toast.title}</div>
                  {toast.description && (
                    <div className="security-toast-desc">{toast.description}</div>
                  )}
                </div>
                <button
                  type="button"
                  className="security-toast-close"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                >
                  <X size={15} />
                </button>
              </div>
            );
          })}
        </div>
        </ModalPortal>
      )}

      {/* Critical security acknowledgement modal */}
      {criticalAlert && (
        <ModalPortal>
        <div className="security-modal-overlay security-modal-overlay-critical" role="alertdialog" aria-modal="true" aria-labelledby="critical-alert-title">
          <div className="security-modal-card security-modal-critical" style={{ maxWidth: '460px' }}>
            <div className="security-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div className="security-icon-badge security-badge-critical">
                  <ShieldAlert size={19} />
                </div>
                <h3 id="critical-alert-title" style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {criticalAlert.title || 'Critical Security Alert'}
                </h3>
              </div>
              <button
                type="button"
                className="security-modal-close"
                onClick={acknowledgeCritical}
                aria-label="Acknowledge alert"
              >
                <X size={18} />
              </button>
            </div>
            <div className="security-modal-body">
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                {criticalAlert.description}
              </p>
            </div>
            <div className="security-modal-footer">
              <button
                type="button"
                className="security-btn-primary"
                onClick={acknowledgeCritical}
              >
                Acknowledge
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* Explicit AI Action Approval Popup */}
      <AiActionApprovalModal
        action={activeAiAction}
        onApprove={handleApproveAiAction}
        onReject={handleRejectAiAction}
        onClose={handleCloseAiAction}
      />
    </SecurityNotificationContext.Provider>
  );
}

export function useSecurityNotifications() {
  const ctx = useContext(SecurityNotificationContext);
  if (!ctx) {
    return {
      notifications: [],
      unreadCount: 0,
      pendingAiActions: [],
      refreshNotifications: () => {},
      refreshPendingAiActions: () => {},
      markAsRead: () => {},
      markAllRead: () => {},
      pushLocalToast: () => {},
      openAiAction: () => {}
    };
  }
  return ctx;
}
