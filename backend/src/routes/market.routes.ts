import { Router } from 'express';
import { requireAuthUser } from '../middleware/auth.middleware.js';
import { createIpRateLimiter } from '../middleware/rateLimit.middleware.js';
import {
  getMarketHistory,
  getMarketQuote,
  isMarketDataConfigured,
  MarketDataError,
  searchMarketSymbols
} from '../services/market.service.js';

const router = Router();
const validSymbol = /^[A-Za-z0-9][A-Za-z0-9 .:/_-]{0,39}$/;
const validExchange = /^[A-Za-z0-9 ._-]{1,40}$/;

const marketRateLimiter = createIpRateLimiter({
  namespace: 'market_api',
  windowMs: 60 * 1000,
  maxRequests: 40,
  message: 'Too many market data requests. Please slow down.'
});

function sendMarketError(res: any, error: any) {
  const status = error instanceof MarketDataError ? error.statusCode : 502;
  return res.status(status).json({ success: false, message: error?.message || 'Market data request failed.' });
}

function getInstrument(req: any, res: any) {
  const symbol = String(req.query.symbol || '').trim();
  const exchange = String(req.query.exchange || '').trim();
  if (!validSymbol.test(symbol) || (exchange && !validExchange.test(exchange))) {
    res.status(400).json({ success: false, message: 'Enter a valid stock symbol and exchange.' });
    return null;
  }
  return { symbol, exchange: exchange || undefined };
}

router.get('/status', (_req, res) => {
  res.json({ success: true, configured: isMarketDataConfigured(), provider: 'Twelve Data' });
});

router.use(requireAuthUser);
router.use(marketRateLimiter);

router.get('/search', async (req, res) => {
  const query = String(req.query.query || '').trim();
  if (query.length < 2 || query.length > 40) {
    return res.status(400).json({ success: false, message: 'Search must be between 2 and 40 characters.' });
  }
  try {
    const results = await searchMarketSymbols(query);
    return res.json({ success: true, results });
  } catch (error) {
    return sendMarketError(res, error);
  }
});

router.get('/quote', async (req, res) => {
  const instrument = getInstrument(req, res);
  if (!instrument) return;
  try {
    const quote = await getMarketQuote(instrument.symbol, instrument.exchange);
    return res.json({ success: true, quote });
  } catch (error) {
    return sendMarketError(res, error);
  }
});

router.get('/history', async (req, res) => {
  const instrument = getInstrument(req, res);
  if (!instrument) return;
  const requestedSize = Number(req.query.outputsize || 30);
  const outputsize = Number.isFinite(requestedSize) ? Math.min(250, Math.max(7, Math.round(requestedSize))) : 30;
  try {
    const history = await getMarketHistory(instrument.symbol, instrument.exchange, outputsize);
    return res.json({ success: true, ...history });
  } catch (error) {
    return sendMarketError(res, error);
  }
});

export default router;
