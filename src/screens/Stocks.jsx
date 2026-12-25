import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Clock3,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  Star,
  X
} from 'lucide-react';
import { marketService } from '../services/marketService';

const WATCHLIST_KEY = 'mr_kanaku_stock_watchlist_';
const RANGE_OPTIONS = [
  { label: '1W', points: 7 },
  { label: '1M', points: 30 },
  { label: '3M', points: 90 },
  { label: '1Y', points: 250 }
];
const QUICK_SYMBOLS = ['RELIANCE', 'TCS', 'HDFCBANK', 'INFY', 'ITC', 'ICICIBANK'];

const readWatchlist = () => {
  try {
    const email = (localStorage.getItem('mr_kanaku_user_email') || 'guest').trim().toLowerCase();
    const saved = JSON.parse(localStorage.getItem(`${WATCHLIST_KEY}${email}`) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

const currency = (value, currencyCode = 'INR') => {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currencyCode || 'INR',
      maximumFractionDigits: number < 100 ? 2 : 2
    }).format(number);
  } catch {
    return `₹${number.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  }
};

const number = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const instrumentKey = (instrument) => `${instrument.symbol}:${instrument.exchange || ''}`.toUpperCase();

function PriceChart({ values, positive }) {
  const points = useMemo(() => {
    const valid = values.filter((item) => Number.isFinite(item.close));
    if (valid.length < 2) return '';
    const prices = valid.map((item) => item.close);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const spread = max - min || Math.max(max * 0.01, 1);
    return valid.map((item, index) => {
      const x = 12 + (index / (valid.length - 1)) * 696;
      const y = 218 - ((item.close - min) / spread) * 194;
      return `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(' ');
  }, [values]);

  if (!points) return <div className="market-chart-empty">Price history will appear when data is available.</div>;
  const stroke = positive ? 'var(--income)' : 'var(--expense)';
  return (
    <svg className="market-chart" viewBox="0 0 720 240" role="img" aria-label="Stock price history chart" preserveAspectRatio="none">
      <defs>
        <linearGradient id="marketChartFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[54, 108, 162, 216].map((y) => <line key={y} x1="0" x2="720" y1={y} y2={y} stroke="var(--chart-grid)" />)}
      <path d={`${points} L 708 228 L 12 228 Z`} fill="url(#marketChartFill)" />
      <path d={points} fill="none" stroke={stroke} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export default function Stocks() {
  const [configured, setConfigured] = useState(null);
  const [watchlist, setWatchlist] = useState(readWatchlist);
  const [selectedKey, setSelectedKey] = useState(() => readWatchlist()[0] ? instrumentKey(readWatchlist()[0]) : '');
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [quotes, setQuotes] = useState({});
  const [history, setHistory] = useState([]);
  const [range, setRange] = useState(RANGE_OPTIONS[1]);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [marketError, setMarketError] = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);

  const selected = watchlist.find((item) => instrumentKey(item) === selectedKey) || watchlist[0] || null;
  const selectedQuote = selected ? quotes[instrumentKey(selected)] : null;
  const quotePrice = number(selectedQuote?.close ?? selectedQuote?.price);
  const previousClose = number(selectedQuote?.previous_close);
  const quoteChange = number(selectedQuote?.change) ?? (quotePrice !== null && previousClose !== null ? quotePrice - previousClose : null);
  const quoteChangePercent = number(selectedQuote?.percent_change) ?? (quoteChange !== null && previousClose ? (quoteChange / previousClose) * 100 : null);
  const isPositive = (quoteChange ?? 0) >= 0;

  useEffect(() => {
    let active = true;
    marketService.getStatus()
      .then((result) => { if (active) setConfigured(Boolean(result.configured)); })
      .catch(() => { if (active) setConfigured(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    try {
      const email = (localStorage.getItem('mr_kanaku_user_email') || 'guest').trim().toLowerCase();
      localStorage.setItem(`${WATCHLIST_KEY}${email}`, JSON.stringify(watchlist));
    } catch {
      // The watchlist remains usable for the current session if storage is unavailable.
    }
  }, [watchlist]);

  useEffect(() => {
    if (!configured || query.trim().length < 2) {
      setSearchResults([]);
      setSearchError('');
      setSearching(false);
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearching(true);
      setSearchError('');
      marketService.search(query.trim(), controller.signal)
        .then((result) => setSearchResults(result.results || []))
        .catch((error) => {
          if (error.name !== 'AbortError') setSearchError(error.message);
        })
        .finally(() => setSearching(false));
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, configured]);

  const refreshQuotes = useCallback(async () => {
    if (!configured || watchlist.length === 0) return;
    setQuoteLoading(true);
    setMarketError('');
    const results = await Promise.allSettled(watchlist.map(async (instrument) => {
      const result = await marketService.getQuote(instrument);
      return [instrumentKey(instrument), result.quote];
    }));
    const nextQuotes = {};
    let failure = '';
    results.forEach((result) => {
      if (result.status === 'fulfilled') nextQuotes[result.value[0]] = result.value[1];
      else if (!failure) failure = result.reason?.message || 'Could not refresh stock prices.';
    });
    setQuotes((current) => ({ ...current, ...nextQuotes }));
    setUpdatedAt(new Date());
    if (failure) setMarketError(failure);
    setQuoteLoading(false);
  }, [configured, watchlist]);

  useEffect(() => {
    refreshQuotes();
  }, [refreshQuotes]);

  useEffect(() => {
    if (!configured || !selected) {
      setHistory([]);
      return undefined;
    }
    const controller = new AbortController();
    setHistoryLoading(true);
    marketService.getHistory(selected, range.points, controller.signal)
      .then((result) => setHistory(result.values || []))
      .catch((error) => {
        if (error.name !== 'AbortError') setMarketError(error.message);
      })
      .finally(() => setHistoryLoading(false));
    return () => controller.abort();
  }, [configured, selectedKey, range, selected]);

  const addToWatchlist = (instrument) => {
    const normalized = {
      symbol: instrument.symbol,
      name: instrument.name || instrument.instrument_name || instrument.symbol,
      exchange: instrument.exchange || '',
      currency: instrument.currency || 'INR'
    };
    const key = instrumentKey(normalized);
    setWatchlist((current) => current.some((item) => instrumentKey(item) === key) ? current : [...current, normalized]);
    setSelectedKey(key);
    setQuery('');
    setSearchResults([]);
  };

  const removeFromWatchlist = (event, instrument) => {
    event.stopPropagation();
    const key = instrumentKey(instrument);
    setWatchlist((current) => current.filter((item) => instrumentKey(item) !== key));
    setQuotes((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    if (selectedKey === key) {
      const next = watchlist.find((item) => instrumentKey(item) !== key);
      setSelectedKey(next ? instrumentKey(next) : '');
    }
  };

  const addQuickSymbol = (symbol) => {
    setQuery(symbol);
  };

  const formattedUpdate = updatedAt
    ? updatedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    : 'Not updated yet';

  return (
    <div className="container page-container animate-fade-in market-page">
      <header className="market-header">
        <div>
          <div className="market-title-row">
            <span className="market-title-icon"><Activity size={20} /></span>
            <div>
              <div className="market-eyebrow">MARKET WATCH</div>
              <h2>Stock Monitor</h2>
            </div>
          </div>
          <p>Track Indian listed stocks, check quotes, and follow price history.</p>
        </div>
        <div className="market-header-actions">
          <span className="market-updated"><Clock3 size={14} /> {formattedUpdate}</span>
          <button className="market-refresh-button" type="button" onClick={refreshQuotes} disabled={!configured || quoteLoading}>
            {quoteLoading ? <LoaderCircle size={16} className="market-spin" /> : <RefreshCw size={16} />}
            Refresh
          </button>
        </div>
      </header>

      {configured === false && (
        <section className="market-setup glass">
          <div className="market-setup-icon"><Activity size={21} /></div>
          <div>
            <h3>Connect live market data</h3>
            <p>Add a Twelve Data API key to <code>backend/.env</code> as <code>TWELVE_DATA_API_KEY=your_key</code>, then restart the backend. The key stays on the server.</p>
            <a href="https://twelvedata.com/docs" target="_blank" rel="noreferrer">View Twelve Data setup guide <ArrowUpRight size={14} /></a>
          </div>
        </section>
      )}
      {marketError && <div className="market-error" role="alert">{marketError}</div>}

      <section className="market-search-wrap">
        <div className="market-search-box">
          <Search size={18} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search Indian stocks by company or ticker..."
            aria-label="Search Indian stocks"
            disabled={!configured}
          />
          {query && <button className="market-clear-search" type="button" onClick={() => setQuery('')} aria-label="Clear search"><X size={17} /></button>}
        </div>
        {configured && query.trim().length >= 2 && (
          <div className="market-search-results">
            {searching && <div className="market-search-status"><LoaderCircle size={16} className="market-spin" /> Searching market symbols…</div>}
            {!searching && searchError && <div className="market-search-status market-search-error">{searchError}</div>}
            {!searching && !searchError && searchResults.length === 0 && <div className="market-search-status">No matching Indian stocks found.</div>}
            {searchResults.map((result) => {
              const key = instrumentKey(result);
              const exists = watchlist.some((item) => instrumentKey(item) === key);
              return (
                <button className="market-search-result" type="button" key={key} onClick={() => addToWatchlist(result)}>
                  <span className="market-result-symbol">{result.symbol}</span>
                  <span className="market-result-name">{result.name}<small>{result.exchange} · {result.currency || 'INR'}</small></span>
                  <span className="market-result-add">{exists ? <><Star size={15} fill="currentColor" /> Saved</> : <><Plus size={16} /> Add</>}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {watchlist.length === 0 ? (
        <section className="market-empty glass">
          <div className="market-empty-icon"><Star size={24} /></div>
          <h3>Your watchlist starts here</h3>
          <p>Search for a company above, or try a popular NSE ticker.</p>
          <div className="market-quick-symbols">
            {QUICK_SYMBOLS.map((symbol) => <button key={symbol} type="button" onClick={() => addQuickSymbol(symbol)} disabled={!configured}>{symbol}</button>)}
          </div>
        </section>
      ) : (
        <div className="market-grid">
          <section className="market-watchlist glass">
            <div className="market-section-heading">
              <div><h3>Watchlist</h3><span>{watchlist.length} {watchlist.length === 1 ? 'stock' : 'stocks'}</span></div>
              <Star size={16} />
            </div>
            <div className="market-watchlist-items">
              {watchlist.map((instrument) => {
                const key = instrumentKey(instrument);
                const quote = quotes[key];
                const price = number(quote?.close ?? quote?.price);
                const change = number(quote?.percent_change);
                return (
                  <div className={`market-watch-row ${selectedKey === key ? 'is-selected' : ''}`} key={key} role="button" tabIndex={0} onClick={() => setSelectedKey(key)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setSelectedKey(key); }}>
                    <span className="market-watch-symbol">{instrument.symbol}</span>
                    <span className="market-watch-name">{instrument.name}<small>{instrument.exchange || 'Listed stock'}</small></span>
                    <span className="market-watch-price">
                      <strong>{quoteLoading && !quote ? '…' : currency(price, quote?.currency || instrument.currency)}</strong>
                      {change !== null && <small className={change >= 0 ? 'market-positive' : 'market-negative'}>{change >= 0 ? '+' : ''}{change.toFixed(2)}%</small>}
                    </span>
                    <button className="market-watch-remove" type="button" onClick={(event) => removeFromWatchlist(event, instrument)} aria-label={`Remove ${instrument.symbol}`}><X size={15} /></button>
                  </div>
                );
              })}
            </div>
            <div className="market-watchlist-footnote">Prices are supplied by Twelve Data and may be delayed by your provider plan.</div>
          </section>

          {selected && (
            <section className="market-detail glass">
              <div className="market-detail-top">
                <div>
                  <div className="market-instrument-label">{selected.exchange || 'MARKET'} <span>·</span> {selected.currency || 'INR'}</div>
                  <h3>{selected.name}</h3>
                  <span className="market-detail-symbol">{selected.symbol}</span>
                </div>
                <div className="market-price-block">
                  <strong>{currency(quotePrice, selectedQuote?.currency || selected.currency)}</strong>
                  {quoteChange !== null && <span className={isPositive ? 'market-positive' : 'market-negative'}>{isPositive ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}{isPositive ? '+' : ''}{currency(quoteChange, selectedQuote?.currency || selected.currency)} ({quoteChangePercent === null ? '—' : `${quoteChangePercent >= 0 ? '+' : ''}${quoteChangePercent.toFixed(2)}%`})</span>}
                </div>
              </div>

              <div className="market-chart-heading">
                <div><h4>Price history</h4><span>Daily closing prices</span></div>
                <div className="market-range-tabs" aria-label="Chart date range">
                  {RANGE_OPTIONS.map((option) => <button key={option.label} type="button" className={range.label === option.label ? 'is-active' : ''} onClick={() => setRange(option)}>{option.label}</button>)}
                </div>
              </div>
              <div className="market-chart-wrap">
                {historyLoading && <div className="market-chart-loading"><LoaderCircle size={20} className="market-spin" /> Loading price history</div>}
                {!historyLoading && <PriceChart values={history} positive={isPositive} />}
              </div>
              {history.length > 0 && (
                <div className="market-chart-dates"><span>{history[0].datetime}</span><span>{history[history.length - 1].datetime}</span></div>
              )}

              <div className="market-stats-grid">
                <div><span>Open</span><strong>{currency(selectedQuote?.open, selectedQuote?.currency || selected.currency)}</strong></div>
                <div><span>Previous close</span><strong>{currency(selectedQuote?.previous_close, selectedQuote?.currency || selected.currency)}</strong></div>
                <div><span>Day high</span><strong>{currency(selectedQuote?.high, selectedQuote?.currency || selected.currency)}</strong></div>
                <div><span>Day low</span><strong>{currency(selectedQuote?.low, selectedQuote?.currency || selected.currency)}</strong></div>
                <div><span>Volume</span><strong>{number(selectedQuote?.volume)?.toLocaleString('en-IN') || '—'}</strong></div>
                <div><span>Quote time</span><strong>{selectedQuote?.datetime || '—'}</strong></div>
              </div>
            </section>
          )}
        </div>
      )}
      <div className="market-disclaimer">Market data is for information only and is not investment advice. Confirm prices with your broker before trading.</div>
    </div>
  );
}
