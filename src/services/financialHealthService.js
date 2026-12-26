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
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchFinancialHealth(path, signal) {
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_URL}${path}`, {
      method: 'GET',
      headers: getAuthHeaders(),
      credentials: 'include',
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error(`Financial health server returned status ${response.status}.`);
    }

    if (!response.ok || !payload.success) {
      if (payload?.sessionExpired) {
        window.dispatchEvent(new CustomEvent('mr-kanaku-session-expired', { detail: payload.message }));
      }
      const error = new Error(payload?.message || `Failed to load financial health data (${response.status}).`);
      error.status = response.status;
      throw error;
    }

    return payload;
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      throw err;
    }
    if (err.message?.includes('Failed to fetch') || err.message?.includes('NetworkError')) {
      throw new Error('Cannot connect to the financial health API. Please check the backend server.');
    }
    throw err;
  } finally {
    if (signal) {
      signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export const financialHealthService = {
  getScore: ({ month, year, signal } = {}) => {
    const params = new URLSearchParams();
    if (month) params.set('month', String(month));
    if (year) params.set('year', String(year));
    const qs = params.toString();
    return fetchFinancialHealth(`/financial-health${qs ? `?${qs}` : ''}`, signal);
  },

  getBreakdown: ({ month, year, signal } = {}) => {
    const params = new URLSearchParams();
    if (month) params.set('month', String(month));
    if (year) params.set('year', String(year));
    const qs = params.toString();
    return fetchFinancialHealth(`/financial-health/breakdown${qs ? `?${qs}` : ''}`, signal);
  },

  getHistory: ({ month, year, months = 6, signal } = {}) => {
    const params = new URLSearchParams();
    if (month) params.set('month', String(month));
    if (year) params.set('year', String(year));
    if (months) params.set('months', String(months));
    const qs = params.toString();
    return fetchFinancialHealth(`/financial-health/history${qs ? `?${qs}` : ''}`, signal);
  }
};
