import { transactionService } from './transactionService';
import { budgetService } from './budgetService';

const API_URL = import.meta.env?.VITE_API_URL || 'http://localhost:5000/api';
const REQUEST_TIMEOUT_MS = 15000;

function getAuthHeaders() {
  const token = localStorage.getItem('auth_token');
  const userId = transactionService.getCurrentUserId();

  if (!token || !token.trim()) {
    throw new Error('Authentication required. Please log in to view reports.');
  }

  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token.trim()}`,
    'X-User-Id': userId
  };
}

function buildFilterQuery(params = {}) {
  const query = new URLSearchParams();
  if (params.preset) query.set('preset', params.preset);
  if (params.startDate) query.set('startDate', params.startDate);
  if (params.endDate) query.set('endDate', params.endDate);
  if (params.type && params.type !== 'all') query.set('type', params.type);
  if (params.category && params.category !== 'all') query.set('category', params.category);
  if (params.search && params.search.trim()) query.set('search', params.search.trim());
  if (params.limit) query.set('limit', String(params.limit));
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

async function apiRequest(path, options = {}) {
  const headers = getAuthHeaders();
  const controller = new AbortController();
  const externalSignal = options.signal;

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_URL}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error(`Reports server returned status ${response.status} (${response.statusText}).`);
    }

    if (!response.ok || !payload.success) {
      throw new Error(payload.message || `Reports request failed (${response.status}).`);
    }

    return payload;
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      if (externalSignal?.aborted) throw err;
      throw new Error('Request timed out. Please ensure the backend server is running.');
    }
    if (err.message?.includes('Failed to fetch') || err.message?.includes('NetworkError')) {
      throw new Error(`Cannot connect to backend at ${API_URL}. Please ensure the backend server is running.`);
    }
    throw err;
  } finally {
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

/**
 * Collects real user data from localStorage without seeding fake/sample records.
 */
function readExistingUserLocalData() {
  const userId = transactionService.getCurrentUserId();
  const transactions = transactionService.getTransactions(userId);
  const budgets = budgetService.getAllBudgets(userId);

  let goals;
  try {
    const rawGoals = localStorage.getItem(`mr_kanaku_goals_${userId}`);
    if (rawGoals) {
      const parsed = JSON.parse(rawGoals);
      if (Array.isArray(parsed)) {
        goals = parsed;
      }
    }
  } catch (err) {
    console.error('Failed to read local goals for sync:', err);
  }

  const payload = { transactions };
  if (budgets && typeof budgets === 'object' && Object.keys(budgets).length > 0) {
    payload.budgets = budgets;
  }
  if (Array.isArray(goals)) {
    payload.goals = goals;
  }
  return payload;
}

export const reportService = {
  syncClientData: (signal) =>
    apiRequest('/reports/sync', {
      method: 'POST',
      body: readExistingUserLocalData(),
      signal
    }),

  getOverview: (params = {}, signal) =>
    apiRequest(`/reports/overview${buildFilterQuery(params)}`, { signal }),

  getSummary: (params = {}, signal) =>
    apiRequest(`/reports/summary${buildFilterQuery(params)}`, { signal }),

  getMonthly: (params = {}, signal) =>
    apiRequest(`/reports/monthly${buildFilterQuery(params)}`, { signal }),

  getCategories: (params = {}, signal) =>
    apiRequest(`/reports/categories${buildFilterQuery(params)}`, { signal }),

  getTrends: (params = {}, signal) =>
    apiRequest(`/reports/trends${buildFilterQuery(params)}`, { signal }),

  getTransactions: (params = {}, signal) =>
    apiRequest(`/reports/date-filtered${buildFilterQuery(params)}`, { signal })
};
