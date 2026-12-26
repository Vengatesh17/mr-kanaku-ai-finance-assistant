import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Info,
  Minus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { financialHealthService } from '../services/financialHealthService';
import { reportService } from '../services/reportService';
import { transactionService } from '../services/transactionService';
import { budgetService } from '../services/budgetService';
import { goalService } from '../services/goalService';
import { useTheme } from '../context/ThemeContext';
import { formatCurrency } from '../utils/formatters';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getToneClass(classification) {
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

function formatShortMonthLabel(ym) {
  if (!ym) return '';
  const [y, m] = String(ym).split('-').map(Number);
  return `${SHORT_MONTHS[(m || 1) - 1] || m} ${String(y || '').slice(-2)}`;
}

function HistoryTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;
  return (
    <div
      style={{
        background: 'var(--chart-tooltip-bg)',
        border: '1px solid var(--gold-border)',
        borderRadius: '10px',
        padding: '10px 12px',
        boxShadow: 'var(--shadow-dropdown)',
        minWidth: '175px'
      }}
    >
      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--gold-text)', marginBottom: '4px' }}>
        {pt.label}
      </div>
      <div style={{ fontSize: '0.84rem', color: 'var(--text-primary)', fontWeight: 700 }}>
        Score: {pt.score !== null ? `${pt.score} / 100` : 'Unavailable'}
      </div>
      <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
        {pt.classification} • {pt.dataCoveragePct}% coverage
      </div>
      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '3px' }}>
        Reconstructed • v{pt.formulaVersion}
      </div>
    </div>
  );
}

function SemicircleGauge({ score, classification }) {
  const radius = 84;
  const stroke = 12;
  const circumference = Math.PI * radius;
  const safeScore = typeof score === 'number' && Number.isFinite(score)
    ? Math.max(0, Math.min(100, Math.round(score)))
    : null;
  const dashOffset = safeScore !== null ? circumference * (1 - safeScore / 100) : circumference;
  const toneClass = getToneClass(classification);

  return (
    <div className={`fhr-gauge-wrap ${toneClass}`} aria-label={safeScore !== null ? `Score ${safeScore} out of 100` : 'Insufficient Data'}>
      <svg viewBox="0 0 200 116" className="fhr-gauge-svg" aria-hidden="true">
        <path
          d="M 16 100 A 84 84 0 0 1 184 100"
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          className="fhr-gauge-track"
        />
        {safeScore !== null && (
          <path
            d="M 16 100 A 84 84 0 0 1 184 100"
            fill="none"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="fhr-gauge-progress"
          />
        )}
      </svg>
      <div className="fhr-gauge-center">
        <span className="fhr-gauge-value font-numeric">{safeScore !== null ? safeScore : '—'}</span>
        <span className="fhr-gauge-sub">{safeScore !== null ? 'out of 100' : 'No score'}</span>
      </div>
    </div>
  );
}

function InsightIcon({ severity }) {
  if (severity === 'positive') return <CheckCircle2 size={16} />;
  if (severity === 'risk') return <ShieldAlert size={16} />;
  if (severity === 'warning') return <AlertTriangle size={16} />;
  return <Info size={16} />;
}

export default function FinancialHealthReport({ month, year, onPeriodChange }) {
  const navigate = useNavigate();
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === 'light';

  const [historyMonths, setHistoryMonths] = useState(6);
  const [breakdown, setBreakdown] = useState(null);
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');

  const breakdownSeqRef = useRef(0);
  const historySeqRef = useRef(0);
  const breakdownAbortRef = useRef(null);
  const historyAbortRef = useRef(null);
  const syncTimerRef = useRef(null);

  const availableYears = useMemo(() => {
    const cy = new Date().getFullYear();
    const list = [cy - 3, cy - 2, cy - 1, cy, cy + 1];
    if (!list.includes(year)) list.push(year);
    return list.sort((a, b) => a - b);
  }, [year]);

  const loadBreakdown = useCallback(
    async ({ syncFirst = false } = {}) => {
      if (breakdownAbortRef.current) breakdownAbortRef.current.abort();
      const controller = new AbortController();
      breakdownAbortRef.current = controller;
      const seq = ++breakdownSeqRef.current;

      setLoading(true);
      setError('');

      try {
        if (syncFirst) {
          try {
            await reportService.syncClientData(controller.signal);
          } catch (e) {
            if (e?.name === 'AbortError') return;
          }
        }
        const res = await financialHealthService.getBreakdown({
          month,
          year,
          signal: controller.signal
        });
        if (seq !== breakdownSeqRef.current || controller.signal.aborted) return;
        setBreakdown(res);
      } catch (err) {
        if (err?.name === 'AbortError' || seq !== breakdownSeqRef.current) return;
        if (import.meta.env?.DEV) {
          console.warn('[FinancialHealthReport] Breakdown diagnostic:', err?.message || err);
        }
        setBreakdown(null);
        const rawMsg = String(err?.message || '');
        setError(
          rawMsg.toLowerCase().includes('route not found') || err?.status === 404
            ? 'Financial health report service is temporarily unavailable. Please try again shortly.'
            : rawMsg || 'Unable to load financial health report.'
        );
      } finally {
        if (seq === breakdownSeqRef.current && !controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [month, year]
  );

  const loadHistory = useCallback(async () => {
    if (historyAbortRef.current) historyAbortRef.current.abort();
    const controller = new AbortController();
    historyAbortRef.current = controller;
    const seq = ++historySeqRef.current;

    setHistoryLoading(true);
    setHistoryError('');

    try {
      const res = await financialHealthService.getHistory({
        month,
        year,
        months: historyMonths,
        signal: controller.signal
      });
      if (seq !== historySeqRef.current || controller.signal.aborted) return;
      setHistory(res);
    } catch (err) {
      if (err?.name === 'AbortError' || seq !== historySeqRef.current) return;
      if (import.meta.env?.DEV) {
        console.warn('[FinancialHealthReport] History diagnostic:', err?.message || err);
      }
      setHistory(null);
      const rawMsg = String(err?.message || '');
      setHistoryError(
        rawMsg.toLowerCase().includes('route not found') || err?.status === 404
          ? 'Historical trend data is temporarily unavailable. Please try again shortly.'
          : rawMsg || 'Unable to load historical financial health data.'
      );
    } finally {
      if (seq === historySeqRef.current && !controller.signal.aborted) {
        setHistoryLoading(false);
      }
    }
  }, [month, year, historyMonths]);

  useEffect(() => {
    loadBreakdown({ syncFirst: false });
    return () => breakdownAbortRef.current?.abort();
  }, [loadBreakdown]);

  useEffect(() => {
    loadHistory();
    return () => historyAbortRef.current?.abort();
  }, [loadHistory]);

  // Auto-refresh after transaction, budget, or goal edits (debounced)
  useEffect(() => {
    const schedule = () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        loadBreakdown({ syncFirst: true });
        loadHistory();
      }, 500);
    };
    const u1 = transactionService.subscribe(schedule);
    const u2 = budgetService.subscribe(schedule);
    const u3 = goalService.subscribe(schedule);
    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      u1();
      u2();
      u3();
    };
  }, [loadBreakdown, loadHistory]);

  const monthLabel = `${MONTH_NAMES[(month || 1) - 1]} ${year}`;
  const chartColors = {
    grid: isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.14)',
    axis: isLight ? '#64748B' : '#94A3B8',
    line: isLight ? '#B8860B' : '#D4AF37'
  };

  const chartData = useMemo(() => {
    if (!history?.points) return [];
    return history.points.map((pt) => ({
      ...pt,
      label: formatShortMonthLabel(pt.yearMonth)
    }));
  }, [history]);

  const renderSkeleton = () => (
    <div className="fhr-stack" role="status" aria-label="Loading Financial Health Report">
      <div className="fhr-card fhr-skeleton-block" style={{ height: '190px' }} />
      <div className="fhr-summary-grid">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="fhr-card fhr-skeleton-block" style={{ height: '86px' }} />
        ))}
      </div>
      <div className="fhr-card fhr-skeleton-block" style={{ height: '260px' }} />
    </div>
  );

  const prevMonth = breakdown?.previousMonth;
  const componentList = breakdown?.components ? Object.values(breakdown.components) : [];
  const explanations = breakdown?.componentExplanations || {};
  const strengths = breakdown?.insights?.strengths || [];
  const improvements = breakdown?.insights?.improvements || [];

  return (
    <div className="fhr-stack animate-fade-in">
      {/* Period Selector & Controls */}
      <div className="fhr-toolbar">
        <div>
          <h2 className="fhr-heading">Financial Health Report</h2>
          <p className="fhr-subheading">
            Internal financial wellness indicator calculated from your recorded MR Kanaku data — not an official credit score or CIBIL score.
          </p>
        </div>

        <div className="fhr-controls">
          <select
            aria-label="Report month"
            className="fhr-select"
            value={month}
            onChange={(e) => onPeriodChange(Number(e.target.value), year)}
          >
            {MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx + 1}>{name}</option>
            ))}
          </select>

          <select
            aria-label="Report year"
            className="fhr-select"
            value={year}
            onChange={(e) => onPeriodChange(month, Number(e.target.value))}
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>

          <button
            type="button"
            className="fhr-retry-btn"
            onClick={() => navigate(`/chatbot?analysis=health&month=${month}&year=${year}`)}
          >
            <Sparkles size={14} />
            <span>Explain with AI</span>
          </button>

          <button
            type="button"
            className="fhr-btn-outline"
            onClick={() => {
              loadBreakdown({ syncFirst: true });
              loadHistory();
            }}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? 'reports-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {loading && !breakdown ? (
        renderSkeleton()
      ) : error && !breakdown ? (
        <div className="fhr-card fhr-error-panel" role="alert">
          <AlertCircle size={24} />
          <div>
            <strong>Unable to load Financial Health Report</strong>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{error}</p>
          </div>
          <button type="button" className="fhr-retry-btn" onClick={() => loadBreakdown({ syncFirst: false })}>
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      ) : breakdown ? (
        <>
          {/* Overview Gauge Card */}
          <section className={`fhr-card fhr-overview-card ${getToneClass(breakdown.classification)}`}>
            <SemicircleGauge score={breakdown.score} classification={breakdown.classification} />

            <div className="fhr-overview-info">
              <div className="fhr-title-row">
                <span className={`fhs-badge ${getToneClass(breakdown.classification)}`}>
                  {breakdown.classification}
                </span>
                {breakdown.isProvisional && (
                  <span className="fhs-provisional-pill">
                    Provisional • {breakdown.dataCoveragePct}% coverage
                  </span>
                )}
                {!breakdown.isProvisional && breakdown.dataCompleteness === 'complete' && (
                  <span className="fhs-badge tone-good">Complete Assessment</span>
                )}
                <span className="fhr-meta-pill">v{breakdown.formulaVersion}</span>
              </div>

              <h3 className="fhr-period-title">{monthLabel}</h3>

              <div className="fhr-meta-grid">
                <div>
                  <span className="fhr-meta-label">Previous Month</span>
                  <div className="fhr-meta-val">
                    {prevMonth?.comparable && prevMonth.delta !== null ? (
                      <span className={`fhr-delta ${prevMonth.delta > 0 ? 'is-up' : prevMonth.delta < 0 ? 'is-down' : ''}`}>
                        {prevMonth.delta > 0 ? <ArrowUpRight size={15} /> : prevMonth.delta < 0 ? <ArrowDownRight size={15} /> : <Minus size={15} />}
                        {prevMonth.delta > 0 ? '+' : ''}{prevMonth.delta} pts vs {formatShortMonthLabel(prevMonth.yearMonth)}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>No comparable prior score</span>
                    )}
                  </div>
                </div>

                <div>
                  <span className="fhr-meta-label">Data Completeness</span>
                  <div className="fhr-meta-val">
                    {breakdown.availableWeight} / {breakdown.totalPossibleWeight} weight points ({breakdown.dataCoveragePct}%)
                  </div>
                </div>

                <div>
                  <span className="fhr-meta-label">Calculated At</span>
                  <div className="fhr-meta-val">
                    {new Date(breakdown.calculatedAt).toLocaleString('en-IN', {
                      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
                    })}
                  </div>
                </div>
              </div>

              {breakdown.missingInformation?.length > 0 && (
                <div className="fhr-missing-note">
                  <Info size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>
                    Missing: {breakdown.missingInformation.join(' • ')}.
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Financial Summary Grid (Actual recorded values clearly labeled) */}
          <section className="fhr-summary-grid">
            <div className="fhr-card fhr-kpi">
              <span className="fhr-meta-label">Recorded Income</span>
              <strong className="fhr-kpi-val font-numeric">{formatCurrency(breakdown.summary.actualIncome)}</strong>
              <span className="fhr-kpi-sub">{breakdown.summary.incomeTransactionCount} transaction(s)</span>
            </div>
            <div className="fhr-card fhr-kpi">
              <span className="fhr-meta-label">Recorded Expenses</span>
              <strong className="fhr-kpi-val font-numeric">{formatCurrency(breakdown.summary.actualExpenses)}</strong>
              <span className="fhr-kpi-sub">{breakdown.summary.expenseTransactionCount} transaction(s)</span>
            </div>
            <div className="fhr-card fhr-kpi">
              <span className="fhr-meta-label">Actual Savings</span>
              <strong className="fhr-kpi-val font-numeric">{formatCurrency(breakdown.summary.actualSavings)}</strong>
              <span className="fhr-kpi-sub">Income minus expenses</span>
            </div>
            <div className="fhr-card fhr-kpi">
              <span className="fhr-meta-label">Savings Rate</span>
              <strong className="fhr-kpi-val font-numeric">
                {breakdown.summary.savingsRatePct !== null ? `${breakdown.summary.savingsRatePct}%` : '—'}
              </strong>
              <span className="fhr-kpi-sub">Target: {breakdown.period.savingsTargetPct}%</span>
            </div>
            <div className="fhr-card fhr-kpi">
              <span className="fhr-meta-label">Budget Utilization</span>
              <strong className="fhr-kpi-val font-numeric">
                {breakdown.summary.budgetUtilizationPct !== null ? `${breakdown.summary.budgetUtilizationPct}%` : '—'}
              </strong>
              <span className="fhr-kpi-sub">Actual vs configured budget</span>
            </div>
            <div className="fhr-card fhr-kpi">
              <span className="fhr-meta-label">Goal Progress</span>
              <strong className="fhr-kpi-val font-numeric">
                {breakdown.summary.goalProgressPct !== null ? `${breakdown.summary.goalProgressPct}%` : '—'}
              </strong>
              <span className="fhr-kpi-sub">Weighted across goals</span>
            </div>
          </section>

          {/* 5-Component Detailed Breakdown */}
          <section className="fhr-section">
            <h3 className="fhr-section-title">Score Breakdown</h3>
            <div className="fhr-breakdown-grid">
              {componentList.map((comp) => {
                const exp = explanations[comp.key] || {};
                const pct = comp.available && comp.score !== null
                  ? Math.max(0, Math.min(100, (comp.score / comp.maxPoints) * 100))
                  : 0;
                return (
                  <div key={comp.key} className="fhr-card fhr-comp-card">
                    <div className="fhr-comp-header">
                      <div>
                        <strong className="fhr-comp-title">{comp.label}</strong>
                        <span className="fhr-comp-status">
                          {comp.available ? 'Included in score' : 'Unavailable — excluded from weight'}
                        </span>
                      </div>
                      <span className="fhr-comp-points font-numeric">
                        {comp.available && comp.score !== null ? comp.score : '—'}
                        <small> / {comp.maxPoints}</small>
                      </span>
                    </div>

                    <div className="fhr-progress-track">
                      <div
                        className={`fhr-progress-fill ${comp.available ? 'is-available' : 'is-missing'}`}
                        style={{ width: `${comp.available ? pct : 0}%` }}
                      />
                    </div>

                    <p className="fhr-comp-text">{exp.explanation || comp.reason}</p>
                    {exp.improvement && (
                      <p className="fhr-comp-tip">{exp.improvement}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Historical Financial Health Chart */}
          <section className="fhr-card fhr-history-card">
            <div className="fhr-history-header">
              <div>
                <div className="fhr-title-row">
                  <h3 className="fhr-section-title" style={{ margin: 0 }}>Financial Health History</h3>
                  {history?.trend && history.trend !== 'insufficient_data' && (
                    <span className={`fhs-badge ${history.trend === 'improving' ? 'tone-positive' : history.trend === 'declining' ? 'tone-warn' : 'tone-good'}`}>
                      {history.trend === 'improving' && <TrendingUp size={12} style={{ marginRight: '4px' }} />}
                      {history.trend === 'declining' && <TrendingDown size={12} style={{ marginRight: '4px' }} />}
                      {history.trend.charAt(0).toUpperCase() + history.trend.slice(1)}
                      {history.trendDelta !== null ? ` (${history.trendDelta > 0 ? '+' : ''}${history.trendDelta})` : ''}
                    </span>
                  )}
                </div>
                <p className="fhr-history-note">
                  Reconstructed from each month’s recorded transactions and budgets (current goals excluded from historical scores). Missing months appear as gaps, never zero.
                </p>
              </div>

              <div className="fhr-range-pills" role="group" aria-label="Historical period">
                {[3, 6, 12].map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`fhr-pill-btn ${historyMonths === m ? 'is-active' : ''}`}
                    onClick={() => setHistoryMonths(m)}
                  >
                    {m}M
                  </button>
                ))}
              </div>
            </div>

            {historyLoading ? (
              <div className="fhr-skeleton-block" style={{ height: '240px', borderRadius: '12px' }} />
            ) : historyError ? (
              <div className="fhr-error-inline">
                <span>{historyError}</span>
                <button type="button" className="fhr-retry-btn" onClick={loadHistory}>
                  <RefreshCw size={13} /> Retry
                </button>
              </div>
            ) : chartData.filter((p) => p.score !== null).length === 0 ? (
              <div className="fhr-empty-box">
                No comparable historical months with both income and expenses found in the selected {historyMonths}-month window.
              </div>
            ) : (
              <div style={{ width: '100%', height: '260px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 12, right: 16, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis dataKey="label" tick={{ fill: chartColors.axis, fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: chartColors.axis, fontSize: 12 }} />
                    <Tooltip content={<HistoryTooltip />} />
                    <Line
                      type="monotone"
                      dataKey="score"
                      stroke={chartColors.line}
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: chartColors.line }}
                      activeDot={{ r: 6 }}
                      connectNulls={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Deterministic Rule-Based Insights (No Gemini AI) */}
          <section className="fhr-insights-grid">
            <div className="fhr-card fhr-insight-panel">
              <h3 className="fhr-section-title">Financial Strengths</h3>
              {strengths.length === 0 ? (
                <p className="fhr-empty-inline">No confirmed strengths yet for this period.</p>
              ) : (
                <div className="fhr-insight-list">
                  {strengths.map((item) => (
                    <div key={item.id} className="fhr-insight-item is-positive">
                      <span className="fhr-insight-icon"><InsightIcon severity={item.severity} /></span>
                      <div>
                        <strong>{item.title}</strong>
                        <p>{item.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="fhr-card fhr-insight-panel">
              <h3 className="fhr-section-title">Improvement Suggestions</h3>
              {improvements.length === 0 ? (
                <p className="fhr-empty-inline">No rule-based improvement issues detected for this period.</p>
              ) : (
                <div className="fhr-insight-list">
                  {improvements.map((item) => (
                    <div key={item.id} className={`fhr-insight-item is-${item.severity}`}>
                      <span className="fhr-insight-icon"><InsightIcon severity={item.severity} /></span>
                      <div>
                        <strong>{item.title}</strong>
                        <p>{item.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
