import { API_URL } from './apiConfig';

const REQUEST_TIMEOUT_MS = 15000;

function getStoredToken() {
  try {
    return (localStorage.getItem('auth_token') || '').trim();
  } catch {
    return '';
  }
}

async function authRequest(endpoint, { method = 'GET', body, token } = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const headers = { 'Content-Type': 'application/json' };
  const authToken = token || getStoredToken();
  if (authToken && !endpoint.startsWith('/auth/login') && !endpoint.startsWith('/auth/register') && !endpoint.startsWith('/auth/2fa/verify-login') && !endpoint.startsWith('/auth/forgot-password') && !endpoint.startsWith('/auth/reset-password')) {
    headers.Authorization = `Bearer ${authToken}`;
  }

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
      throw new Error(`Authentication server returned status ${response.status}.`);
    }

    if (!response.ok || !payload.success) {
      const error = new Error(payload.message || `Authentication failed (${response.status}).`);
      error.status = response.status;
      if (payload.locked) error.locked = true;
      if (payload.rateLimited) error.rateLimited = true;
      if (payload.sessionExpired) error.sessionExpired = true;
      if (payload.lockUntil) error.lockUntil = payload.lockUntil;
      if (typeof payload.remainingSeconds === 'number') {
        error.remainingSeconds = payload.remainingSeconds;
      }
      if (typeof payload.retryAfterSeconds === 'number') {
        error.retryAfterSeconds = payload.retryAfterSeconds;
      }
      throw error;
    }

    return payload;
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      throw new Error('Request timed out. Please ensure the backend server is running.');
    }
    if (err.message?.includes('Failed to fetch') || err.message?.includes('NetworkError')) {
      throw new Error(`Cannot connect to backend at ${API_URL}. Please ensure the backend server is running.`);
    }
    throw err;
  }
}

export const authService = {
  register: ({ fullName, name, email, password, confirmPassword }) =>
    authRequest('/auth/register', {
      method: 'POST',
      body: { fullName: fullName || name, email, password, confirmPassword }
    }),

  login: ({ email, password }) =>
    authRequest('/auth/login', {
      method: 'POST',
      body: { email, password }
    }),

  verify2FALogin: ({ challengeToken, code, recoveryCode }) =>
    authRequest('/auth/2fa/verify-login', {
      method: 'POST',
      body: { challengeToken, code, recoveryCode }
    }),

  logout: (token) =>
    authRequest('/auth/logout', {
      method: 'POST',
      token
    }),

  logoutAll: () =>
    authRequest('/auth/logout-all', {
      method: 'POST'
    }),

  getMe: (token) =>
    authRequest('/auth/me', {
      method: 'GET',
      token
    }),

  changePassword: ({ currentPassword, newPassword }) =>
    authRequest('/auth/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword }
    }),

  forgotPassword: (email) =>
    authRequest('/auth/forgot-password', {
      method: 'POST',
      body: { email }
    }),

  resetPassword: ({ token, newPassword }) =>
    authRequest('/auth/reset-password', {
      method: 'POST',
      body: { token, newPassword }
    }),

  setup2FA: () =>
    authRequest('/auth/2fa/setup', {
      method: 'POST'
    }),

  enable2FA: (code) =>
    authRequest('/auth/2fa/enable', {
      method: 'POST',
      body: { code }
    }),

  disable2FA: ({ currentPassword, code }) =>
    authRequest('/auth/2fa/disable', {
      method: 'POST',
      body: { currentPassword, code }
    }),

  regenerateRecoveryCodes: (currentPassword) =>
    authRequest('/auth/2fa/recovery-codes/regenerate', {
      method: 'POST',
      body: { currentPassword }
    })
};
