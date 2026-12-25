const API_URL = import.meta.env?.VITE_API_URL || 'http://localhost:5000/api';
const REQUEST_TIMEOUT_MS = 15000;

async function authRequest(endpoint, { method = 'GET', body, token } = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const response = await fetch(`${API_URL}${endpoint}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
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

  getMe: (token) =>
    authRequest('/auth/me', {
      method: 'GET',
      token
    })
};
