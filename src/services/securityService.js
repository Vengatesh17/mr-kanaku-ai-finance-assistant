import { API_URL } from './apiConfig';

const REQUEST_TIMEOUT_MS = 15000;

function getToken() {
  try {
    return (localStorage.getItem('auth_token') || '').trim();
  } catch {
    return '';
  }
}

async function securityRequest(endpoint, { method = 'GET', body, signal } = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_URL}${endpoint}`, {
      method,
      headers,
      credentials: 'include',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error(`Security server returned status ${response.status}.`);
    }

    if (!response.ok || !payload.success) {
      const error = new Error(payload.message || `Security request failed (${response.status}).`);
      error.status = response.status;
      if (payload.sessionExpired) {
        error.sessionExpired = true;
        window.dispatchEvent(new CustomEvent('mr-kanaku-session-expired', { detail: payload.message }));
      }
      throw error;
    }

    return payload;
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      if (signal?.aborted) throw err;
      throw new Error('Request timed out. Please try again.');
    }
    throw err;
  } finally {
    if (signal) {
      signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export const securityService = {
  // Sessions
  getSessions: (signal) => securityRequest('/security/sessions', { signal }),
  revokeSession: (sessionId) => securityRequest(`/security/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' }),

  // Audit & Login History
  getLoginHistory: (limit = 30, signal) => securityRequest(`/security/login-history?limit=${limit}`, { signal }),

  // Security Notifications
  getNotifications: (limit = 30, signal) => securityRequest(`/security/notifications?limit=${limit}`, { signal }),
  getPendingToasts: (signal) => securityRequest('/security/notifications/pending-toasts', { signal }),
  markNotificationRead: (id, acknowledge = false) =>
    securityRequest(`/security/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
      body: { acknowledge }
    }),
  markAllNotificationsRead: () =>
    securityRequest('/security/notifications/read-all', { method: 'PATCH' }),
  getNotificationPreferences: (signal) =>
    securityRequest('/security/notification-preferences', { signal }),
  updateNotificationPreferences: (prefs) =>
    securityRequest('/security/notification-preferences', { method: 'PATCH', body: prefs }),

  // AI Permissions & Approval Workflow
  getAiPermissions: (signal) => securityRequest('/security/ai-permissions', { signal }),
  updateAiPermissions: (prefs) =>
    securityRequest('/security/ai-permissions', { method: 'PATCH', body: prefs }),
  getPendingAiActions: (signal) => securityRequest('/security/ai-actions/pending', { signal }),
  proposeAiAction: (payload) =>
    securityRequest('/security/ai-actions/propose', { method: 'POST', body: payload }),
  approveAiAction: (actionId) =>
    securityRequest(`/security/ai-actions/${encodeURIComponent(actionId)}/approve`, { method: 'POST' }),
  rejectAiAction: (actionId) =>
    securityRequest(`/security/ai-actions/${encodeURIComponent(actionId)}/reject`, { method: 'POST' })
};
