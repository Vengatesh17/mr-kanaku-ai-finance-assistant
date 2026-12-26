import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, RefreshCw, AlertCircle } from 'lucide-react';
import { financialHealthService } from '../services/financialHealthService';
import { reportService } from '../services/reportService';
import { transactionService } from '../services/transactionService';
import { budgetService } from '../services/budgetService';
import { goalService } from '../services/goalService';

const RING_SIZE = 68;
const RING_STROKE = 6;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function getClassificationTone(classification) {
  switch (classification) {
    case 'Excellent':
    case 'Very Good':
      return 'tone-positive';
    case 'Good':
      return 'tone-good';
    case 'Needs Improvement':
      return 'tone-warn';
    case 'Financial Risk':
      return 'tone-risk';
    default:
      return 'tone-muted';
  }
}

function getDescription(data, monthLabel) {
  if (!data) return 'Calculated from your recorded transactions, budgets, and goals.';
  if (data.dataCompleteness === 'insufficient_data' || data.score === null) {
    return 'Reliable score unavailable. Record both income and expenses for this month.';
  }
  if (data.isProvisional) {
    return `Provisional indicator for ${monthLabel} (${data.dataCoveragePct}% data coverage).`;
  }
  return `Based on your recorded ${monthLabel} income, expenses, budgets, and goals.`;
}

export default function FinancialHealthCard({ year, month, monthLabel }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const requestSeqRef = useRef(0);
  const activeAbortRef = useRef(null);
  const syncTimerRef = useRef(null);

  const fetchScore = useCallback(
    async ({ syncFirst = false } = {}) => {
      if (activeAbortRef.current) {
        activeAbortRef.current.abort();
      }
      const controller = new AbortController();
      activeAbortRef.current = controller;
      const reqId = ++requestSeqRef.current;

      setLoading(true);
      setError('');

      try {
        if (syncFirst) {
          try {
            await reportService.syncClientData(controller.signal);
          } catch (syncErr) {
            if (syncErr?.name === 'AbortError') return;
            // Continue to fetch from current MongoDB state even if optional client sync fails
          }
        }

        const result = await financialHealthService.getScore({
          month,
          year,
          signal: controller.signal
        });

        if (reqId !== requestSeqRef.current || controller.signal.aborted) return;
        setData(result);
      } catch (err) {
        if (err?.name === 'AbortError' || reqId !== requestSeqRef.current) return;
        if (import.meta.env?.DEV) {
          console.warn('[FinancialHealthCard] Diagnostic error:', err?.message || err);
        }
        setData(null);
        const rawMsg = String(err?.message || '');
        const userMessage =
          rawMsg.toLowerCase().includes('route not found') || err?.status === 404
            ? 'Financial health service is temporarily unavailable. Please try again shortly.'
            : rawMsg || 'Unable to load financial health score.';
        setError(userMessage);
      } finally {
        if (reqId === requestSeqRef.current && !controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [month, year]
  );

  // Fetch on mount and whenever selected month/year changes
  useEffect(() => {
    fetchScore({ syncFirst: false });
    return () => {
      if (activeAbortRef.current) {
        activeAbortRef.current.abort();
      }
    };
  }, [fetchScore]);

  // Refresh after income, expense, budget, or goal updates (debounced to prevent duplicate requests)
  useEffect(() => {
    const scheduleRefresh = () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        fetchScore({ syncFirst: true });
      }, 450);
    };

    const unsubTx = transactionService.subscribe(scheduleRefresh);
    const unsubBudget = budgetService.subscribe(scheduleRefresh);
    const unsubGoals = goalService.subscribe(scheduleRefresh);

    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      unsubTx();
      unsubBudget();
      unsubGoals();
    };
  }, [fetchScore]);

  const handleNavigateAnalytics = () => {
    navigate(`/analytics?tab=financial-health&month=${month}&year=${year}`);
  };

  // Loading Skeleton
  if (loading && !data) {
    return (
      <div className="fhs-card fhs-skeleton-card" role="status" aria-label="Loading Financial Health Score">
        <div className="fhs-left">
          <div className="fhs-skeleton-ring" />
          <div className="fhs-text-col">
            <div className="fhs-skeleton-line fhs-skeleton-title" />
            <div className="fhs-skeleton-line fhs-skeleton-desc" />
          </div>
        </div>
        <div className="fhs-skeleton-chevron" />
      </div>
    );
  }

  // Error State with Retry (never shows fake score or navigates away on Retry)
  if (error && !data) {
    return (
      <div className="fhs-card fhs-error-card" role="alert">
        <div className="fhs-left">
          <div className="fhs-error-icon" aria-hidden="true">
            <AlertCircle size={22} />
          </div>
          <div className="fhs-text-col">
            <div className="fhs-title-row">
              <h3 className="fhs-title">Financial Health Score</h3>
              <span className="fhs-badge tone-muted">Unavailable</span>
            </div>
            <p className="fhs-desc">{error}</p>
          </div>
        </div>
        <button
          type="button"
          className="fhs-retry-btn"
          onClick={() => fetchScore({ syncFirst: false })}
        >
          <RefreshCw size={14} />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  const score = typeof data?.score === 'number' && Number.isFinite(data.score)
    ? Math.max(0, Math.min(100, Math.round(data.score)))
    : null;
  const classification = data?.classification || 'Insufficient Data';
  const toneClass = getClassificationTone(classification);
  const progressOffset =
    score !== null
      ? RING_CIRCUMFERENCE * (1 - score / 100)
      : RING_CIRCUMFERENCE;

  return (
    <button
      type="button"
      className={`fhs-card fhs-interactive ${toneClass}`}
      onClick={handleNavigateAnalytics}
      aria-label={`Financial Health Score: ${score !== null ? `${score} out of 100, ${classification}` : 'Insufficient Data'}. View Analytics.`}
    >
      <div className="fhs-left">
        {/* Circular Score Indicator */}
        <div className="fhs-ring-wrap" aria-hidden="true">
          <svg
            width={RING_SIZE}
            height={RING_SIZE}
            viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
            className="fhs-ring-svg"
          >
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              fill="none"
              strokeWidth={RING_STROKE}
              className="fhs-ring-track"
            />
            {score !== null && (
              <circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_RADIUS}
                fill="none"
                strokeWidth={RING_STROKE}
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={progressOffset}
                className="fhs-ring-progress"
              />
            )}
          </svg>
          <span className="fhs-ring-value font-numeric">
            {score !== null ? score : '—'}
          </span>
        </div>

        {/* Title, Classification, Provisional pill, Description */}
        <div className="fhs-text-col">
          <div className="fhs-title-row">
            <h3 className="fhs-title">Financial Health Score</h3>
            <span className={`fhs-badge ${toneClass}`}>{classification}</span>
            {data?.isProvisional && score !== null && (
              <span className="fhs-provisional-pill">Provisional</span>
            )}
          </div>
          <p className="fhs-desc">{getDescription(data, monthLabel)}</p>
        </div>
      </div>

      <span className="fhs-chevron-wrap" aria-hidden="true">
        <ChevronRight size={20} />
      </span>
    </button>
  );
}
