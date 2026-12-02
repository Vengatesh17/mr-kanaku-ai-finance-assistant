const API_URL = import.meta.env?.VITE_API_URL || 'http://localhost:5000/api';

async function request(path, signal) {
  const response = await fetch(`${API_URL}${path}`, { signal });
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Market server returned status ${response.status}.`);
  }
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || `Market request failed (${response.status}).`);
  }
  return payload;
}

export const marketService = {
  getStatus: () => request('/market/status'),
  search: (query, signal) => request(`/market/search?query=${encodeURIComponent(query)}`, signal),
  getQuote: (instrument, signal) => {
    const params = new URLSearchParams({ symbol: instrument.symbol });
    if (instrument.exchange) params.set('exchange', instrument.exchange);
    return request(`/market/quote?${params}`, signal);
  },
  getHistory: (instrument, outputsize, signal) => {
    const params = new URLSearchParams({ symbol: instrument.symbol, outputsize: String(outputsize) });
    if (instrument.exchange) params.set('exchange', instrument.exchange);
    return request(`/market/history?${params}`, signal);
  }
};
