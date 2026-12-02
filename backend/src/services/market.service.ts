import { config } from '../config/env.config.js';

const TWELVE_DATA_URL = 'https://api.twelvedata.com';
const responseCache = new Map<string, { expiresAt: number; value: any }>();

export class MarketDataError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = 'MarketDataError';
    this.statusCode = statusCode;
  }
}

export const isMarketDataConfigured = () => Boolean(config.twelveDataApiKey);

async function requestMarketData(path: string, params: Record<string, string>) {
  if (!config.twelveDataApiKey) {
    throw new MarketDataError('Stock data is not configured. Add TWELVE_DATA_API_KEY to backend/.env.', 503);
  }

  const url = new URL(path, TWELVE_DATA_URL);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  const cacheKey = `${path}?${new URLSearchParams(params).toString()}`;
  const cached = responseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  if (cached) responseCache.delete(cacheKey);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, {
      headers: { Authorization: `apikey ${config.twelveDataApiKey}` },
      signal: controller.signal
    });
    const payload = await response.json() as Record<string, any>;

    if (!response.ok || payload.status === 'error' || payload.code) {
      const providerMessage = payload.message || payload.msg || `Market data provider returned ${response.status}`;
      throw new MarketDataError(providerMessage, response.status === 429 ? 429 : 502);
    }
    const ttl = path === '/quote' ? 30_000 : path === '/symbol_search' ? 5 * 60_000 : 5 * 60_000;
    responseCache.set(cacheKey, { value: payload, expiresAt: Date.now() + ttl });
    return payload;
  } catch (error: any) {
    if (error instanceof MarketDataError) throw error;
    if (error?.name === 'AbortError') {
      throw new MarketDataError('The market data provider took too long to respond.', 504);
    }
    throw new MarketDataError('Could not reach the market data provider. Try again shortly.');
  } finally {
    clearTimeout(timeout);
  }
}

export async function searchMarketSymbols(query: string) {
  const payload = await requestMarketData('/symbol_search', {
    symbol: query,
    country: 'India',
    outputsize: '12'
  });

  return (payload.data || []).map((item: Record<string, string>) => ({
    symbol: item.symbol,
    name: item.instrument_name,
    exchange: item.exchange,
    currency: item.currency,
    country: item.country,
    type: item.instrument_type
  })).filter((item: Record<string, string>) => item.symbol && item.name);
}

export async function getMarketQuote(symbol: string, exchange?: string) {
  const payload = await requestMarketData('/quote', {
    symbol,
    ...(exchange ? { exchange } : {})
  });
  return payload;
}

export async function getMarketHistory(symbol: string, exchange: string | undefined, outputsize: number) {
  const payload = await requestMarketData('/time_series', {
    symbol,
    interval: '1day',
    outputsize: String(outputsize),
    order: 'asc',
    ...(exchange ? { exchange } : {})
  });
  return {
    meta: payload.meta,
    values: (payload.values || []).map((item: Record<string, string>) => ({
      datetime: item.datetime,
      open: Number(item.open),
      high: Number(item.high),
      low: Number(item.low),
      close: Number(item.close),
      volume: Number(item.volume || 0)
    }))
  };
}
