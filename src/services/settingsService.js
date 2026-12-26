import { API_URL } from './apiConfig';

const REQUEST_TIMEOUT_MS = 15000;

function getAuthHeaders() {
  let token = '';
  try {
    token = (localStorage.getItem('auth_token') || '').trim();
  } catch {
    token = '';
  }
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function request(path, { method = 'GET', body, signal } = {}) {
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_URL}${path}`, {
      method,
      headers: getAuthHeaders(),
      credentials: 'include',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal
    });

    clearTimeout(timeoutId);
    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error(`Settings server returned status ${response.status}.`);
    }

    if (!response.ok || !payload.success) {
      if (payload?.sessionExpired) {
        window.dispatchEvent(new CustomEvent('mr-kanaku-session-expired', { detail: payload.message }));
      }
      const err = new Error(payload?.message || `Settings request failed (${response.status}).`);
      err.status = response.status;
      throw err;
    }

    return payload;
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') throw err;
    if (err.message?.includes('Failed to fetch') || err.message?.includes('NetworkError')) {
      throw new Error('Cannot connect to settings API. Please ensure the backend server is running.');
    }
    throw err;
  } finally {
    if (signal) signal.removeEventListener('abort', onExternalAbort);
  }
}

export const settingsService = {
  getNotificationSettings: (signal) => request('/settings/notifications', { signal }),
  updateNotificationSettings: (patch) => request('/settings/notifications', { method: 'PATCH', body: patch }),
  resetNotificationSettings: () => request('/settings/notifications/reset', { method: 'POST' })
};
