import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Calendar,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Loader2,
  Percent,
  PieChart as PieChartIcon,
  PiggyBank,
  RefreshCw,
  Search,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { reportService } from '../services/reportService';
import { ALL_CATEGORIES, transactionService } from '../services/transactionService';
import { formatCompactNumber, formatCurrency, formatDate } from '../utils/formatters';
import { exportReportCsv, exportReportPdf } from '../utils/reportExport';
import { useTheme } from '../context/ThemeContext';

const FILTER_PRESETS = [
  { id: 'today', label: 'Today' },
  { id: 'this_week', label: 'This Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'last_3_months', label: 'Last 3 Months' },
  { id: 'this_year', label: 'This Year' },
  { id: 'custom', label: 'Custom Date Range' }
];

const getDefaultCustomDates = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return {
    start: `${y}-${m}-01`,
    end: `${y}-${m}-${d}`
  };
};

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div
      style={{
        background: 'var(--chart-tooltip-bg)',
        border: '1px solid var(--gold-border)',
        borderRadius: '12px',
        padding: '10px 14px',
        boxShadow: 'var(--shadow-dropdown)',
        minWidth: '170px'
      }}
    >
      {label && (
        <div
          style={{
            fontSize: '0.78rem',
            fontWeight: 700,
            color: 'var(--gold-text)',
            marginBottom: '6px',
            borderBottom: '1px solid var(--border-color)',
            paddingBottom: '4px'
          }}
        >
          {label}
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        {payload.map((entry, idx) => {
          const isRate = String(entry.dataKey || '').toLowerCase().includes('rate');
          const valDisplay = isRate
            ? `${Number(entry.value || 0).toFixed(1)}%`
            : formatCurrency(entry.value || 0);
          return (
            <div
              key={`${entry.name}-${idx}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '14px',
                fontSize: '0.8rem'
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)' }}>
                <span
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    backgroundColor: entry.color || entry.payload?.color || 'var(--gold)'
                  }}
                />
                {entry.name}
              </span>
              <strong className="font-numeric" style={{ color: 'var(--text-primary)' }}>
                {valDisplay}
              </strong>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CategoryPieTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div
      style={{
        background: 'var(--chart-tooltip-bg)',
        border: '1px solid var(--gold-border)',
        borderRadius: '12px',
        padding: '10px 14px',
        boxShadow: 'var(--shadow-dropdown)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
        <span
          style={{
            width: '10px',
            height: '10px',
            borderRadius: '50%',
            backgroundColor: item.color || 'var(--gold)'
          }}
        />
        <strong style={{ color: 'var(--text-primary)', fontSize: '0.85rem' }}>{item.category}</strong>
      </div>
      <div className="font-numeric" style={{ color: 'var(--gold-text)', fontWeight: 700, fontSize: '0.92rem' }}>
        {formatCurrency(item.amount)}
      </div>
      <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', marginTop: '2px' }}>
        {Number(item.percentage || 0).toFixed(1)}% of expenses • {item.count || 0} txns
      </div>
    </div>
  );
}

export default function Reports() {
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === 'light';
  const chartColors = {
    grid: isLight ? 'rgba(15, 23, 42, 0.09)' : 'rgba(148, 163, 184, 0.14)',
    axis: isLight ? '#64748B' : '#94A3B8',
    legend: isLight ? '#334155' : '#CBD5E1',
    income: isLight ? '#15803D' : '#22C55E',
    expense: isLight ? '#DC2626' : '#EF4444',
    gold: '#D4AF37',
    pieStroke: isLight ? '#FFFFFF' : '#151A23'
  };

  const defaults = useMemo(() => getDefaultCustomDates(), []);
  const [preset, setPreset] = useState('this_month');
  const [draftStartDate, setDraftStartDate] = useState(defaults.start);
  const [draftEndDate, setDraftEndDate] = useState(defaults.end);
  const [appliedStartDate, setAppliedStartDate] = useState(defaults.start);
  const [appliedEndDate, setAppliedEndDate] = useState(defaults.end);
  const [customError, setCustomError] = useState('');

  // Table sub-filters
  const [txTypeFilter, setTxTypeFilter] = useState('all');
  const [txCategoryFilter, setTxCategoryFilter] = useState('all');
  const [txSearch, setTxSearch] = useState('');

  // Report API state
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [exportStatus, setExportStatus] = useState('');
  const [reportData, setReportData] = useState(null);

  const hasSyncedInitialRef = useRef(false);
  const activeControllerRef = useRef(null);

  const userEmail = useMemo(() => {
    return localStorage.getItem('mr_kanaku_user_email') || transactionService.getCurrentUserId();
  }, []);

  const fetchReports = useCallback(
    async ({ forceSync = false, background = false } = {}) => {
      if (activeControllerRef.current) {
        activeControllerRef.current.abort();
      }
      const controller = new AbortController();
      activeControllerRef.current = controller;

      if (background) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        if (forceSync || !hasSyncedInitialRef.current) {
          await reportService.syncClientData(controller.signal);
          hasSyncedInitialRef.current = true;
        }

        const params = {
          preset,
          ...(preset === 'custom'
            ? { startDate: appliedStartDate, endDate: appliedEndDate }
            : {})
        };

        const overview = await reportService.getOverview(params, controller.signal);
        if (!controller.signal.aborted) {
          setReportData(overview);
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(err.message || 'Failed to load financial reports from MongoDB.');
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [preset, appliedStartDate, appliedEndDate]
  );

  useEffect(() => {
    fetchReports({ forceSync: false });
    return () => {
      if (activeControllerRef.current) {
        activeControllerRef.current.abort();
      }
    };
  }, [fetchReports]);

  // Keep Reports automatically synced when transactions/budgets change in localStorage
  useEffect(() => {
    const handleUpdate = () => {
      fetchReports({ forceSync: true, background: true });
    };
    const unsubTx = transactionService.subscribe(handleUpdate);
    return () => unsubTx();
  }, [fetchReports]);

  const handleSelectPreset = (nextPreset) => {
    setCustomError('');
    setPreset(nextPreset);
  };

  const handleApplyCustomRange = (e) => {
    e.preventDefault();
    if (!draftStartDate || !draftEndDate) {
      setCustomError('Please select both start and end dates.');
      return;
    }
    if (draftStartDate > draftEndDate) {
      setCustomError('Start date cannot be after end date.');
      return;
    }
    setCustomError('');
    setAppliedStartDate(draftStartDate);
    setAppliedEndDate(draftEndDate);
    setPreset('custom');
  };

  const summary = reportData?.summary || {
    totalIncome: 0,
    totalExpenses: 0,
    netSavings: 0,
    savingsRate: 0,
    transactionCount: 0,
    incomeCount: 0,
    expenseCount: 0,
    budgetSummary: null,
    goalsSummary: null
  };

  const monthlyList = reportData?.monthly?.months || [];
  const monthlyAverages = reportData?.monthly?.averages || {
    avgMonthlyIncome: 0,
    avgMonthlyExpenses: 0,
    avgMonthlySavings: 0
  };
  const currentMonthSummary = reportData?.monthly?.currentMonth || null;
  const categoryList = reportData?.categories?.categories || [];
  const topCategory = reportData?.categories?.topCategory || null;
  const trendList = reportData?.trends?.trends || [];
  const trendGranularity = reportData?.trends?.granularity || 'month';
  const allTransactions = useMemo(() => reportData?.transactions || [], [reportData]);
  const activeDateRange = reportData?.dateRange || {
    preset,
    label: FILTER_PRESETS.find((p) => p.id === preset)?.label || 'Selected Range',
    startDate: appliedStartDate,
    endDate: appliedEndDate
  };

  // Filtered transaction details table
  const filteredTransactions = useMemo(() => {
    return allTransactions.filter((tx) => {
      if (txTypeFilter !== 'all' && tx.type !== txTypeFilter) return false;
      if (txCategoryFilter !== 'all' && tx.category !== txCategoryFilter) return false;
      if (txSearch.trim()) {
        const q = txSearch.trim().toLowerCase();
        const desc = String(tx.description || '').toLowerCase();
        const cat = String(tx.category || '').toLowerCase();
        if (!desc.includes(q) && !cat.includes(q)) return false;
      }
      return true;
    });
  }, [allTransactions, txTypeFilter, txCategoryFilter, txSearch]);

  const availableCategoriesForFilter = useMemo(() => {
    const fromData = new Set(allTransactions.map((t) => t.category).filter(Boolean));
    ALL_CATEGORIES.forEach((c) => fromData.add(c));
    return Array.from(fromData).sort();
  }, [allTransactions]);

  const showToast = (msg) => {
    setExportStatus(msg);
    setTimeout(() => setExportStatus(''), 3000);
  };

  const handleExportCsv = () => {
    exportReportCsv({
      userEmail,
      dateRange: activeDateRange,
      summary,
      monthly: monthlyList,
      categories: categoryList,
      transactions: filteredTransactions
    });
    showToast('CSV report downloaded');
  };

  const handleExportPdf = () => {
    exportReportPdf({
      userEmail,
      dateRange: activeDateRange,
      summary,
      monthly: monthlyList,
      categories: categoryList,
      transactions: filteredTransactions
    });
    showToast('PDF report downloaded');
  };

  const hasTransactions = summary.transactionCount > 0;
  const savingsPositive = summary.netSavings >= 0;

  return (
    <div className="reports-page animate-fade-in">
      {/* Header & Export Controls */}
      <div className="reports-card">
        <div className="reports-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '13px',
                  display: 'grid',
                  placeItems: 'center',
                  background: 'rgba(223, 167, 82, 0.14)',
                  border: '1px solid rgba(223, 167, 82, 0.35)',
                  color: 'var(--gold-text)'
                }}
              >
                <FileText size={21} />
              </div>
              <div>
                <div
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    letterSpacing: '0.14em',
                    color: 'var(--gold-text)',
                    textTransform: 'uppercase'
                  }}
                >
                  MR Kanaku Analytics & Statements
                </div>
                <h1 style={{ margin: 0, fontSize: 'clamp(1.4rem, 2.2vw, 1.9rem)', color: 'var(--text-primary)' }}>
                  Financial <span className="text-gradient">Reports</span>
                </h1>
              </div>
            </div>
            <p style={{ margin: '10px 0 0', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              Live MongoDB financial summary, monthly trends, expense breakdowns, and exportable statements
              {activeDateRange?.startDate && activeDateRange?.endDate
                ? ` • ${activeDateRange.label} (${activeDateRange.startDate} to ${activeDateRange.endDate})`
                : ''}
            </p>
          </div>

          <div className="reports-header-actions">
            <button
              type="button"
              className="reports-btn"
              onClick={() => fetchReports({ forceSync: true, background: true })}
              disabled={loading || refreshing}
              title="Sync and refresh data from MongoDB"
            >
              <RefreshCw size={15} className={refreshing ? 'reports-spin' : ''} />
              <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              className="reports-btn"
              onClick={handleExportCsv}
              disabled={loading || !reportData}
            >
              <FileSpreadsheet size={16} color="#34D399" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              className="reports-btn reports-btn-gold"
              onClick={handleExportPdf}
              disabled={loading || !reportData}
            >
              <Download size={16} />
              <span>Download PDF</span>
            </button>
          </div>
        </div>

        {exportStatus && (
          <div
            style={{
              marginTop: '12px',
              padding: '8px 14px',
              borderRadius: '10px',
              background: 'rgba(16, 185, 129, 0.14)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              color: 'var(--income)',
              fontSize: '0.82rem',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <Sparkles size={14} />
            <span>{exportStatus}</span>
          </div>
        )}

        {/* Date Filter Bar */}
        <div
          style={{
            marginTop: '18px',
            paddingTop: '16px',
            borderTop: '1px solid var(--border-color)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '0.82rem', fontWeight: 600 }}>
            <Calendar size={15} color="#DFA752" />
            <span>Report Period Filter</span>
          </div>

          <div className="reports-filter-pills">
            {FILTER_PRESETS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`reports-pill ${preset === item.id ? 'is-active' : ''}`}
                onClick={() => handleSelectPreset(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {preset === 'custom' && (
            <form
              onSubmit={handleApplyCustomRange}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'flex-end',
                gap: '12px',
                padding: '14px',
                borderRadius: '12px',
                background: 'var(--bg-card-subtle)',
                border: '1px solid rgba(223, 167, 82, 0.24)'
              }}
            >
              <div style={{ minWidth: '170px', flex: '0 1 200px' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Start Date
                </label>
                <input
                  type="date"
                  value={draftStartDate}
                  onChange={(e) => setDraftStartDate(e.target.value)}
                  style={{ padding: '9px 12px', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ minWidth: '170px', flex: '0 1 200px' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  End Date
                </label>
                <input
                  type="date"
                  value={draftEndDate}
                  onChange={(e) => setDraftEndDate(e.target.value)}
                  style={{ padding: '9px 12px', fontSize: '0.85rem' }}
                />
              </div>

              <button type="submit" className="reports-btn reports-btn-gold" style={{ height: '40px' }}>
                Apply Range
              </button>

              {customError && (
                <span style={{ color: 'var(--expense)', fontSize: '0.8rem', fontWeight: 600 }}>{customError}</span>
              )}
            </form>
          )}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div
          className="reports-card"
          style={{
            borderColor: 'var(--expense-border)',
            background: 'var(--expense-soft)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: 'var(--expense)' }}>
            <AlertCircle size={20} color="#F87171" />
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Unable to load report data</div>
              <div style={{ fontSize: '0.83rem', opacity: 0.9 }}>{error}</div>
            </div>
          </div>
          <button
            type="button"
            className="reports-btn"
            onClick={() => fetchReports({ forceSync: true })}
          >
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading ? (
        <div
          className="reports-card"
          style={{
            minHeight: '280px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px'
          }}
        >
          <Loader2 size={32} color="#DFA752" className="reports-spin" />
          <div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>Loading MongoDB financial reports...</div>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.82rem' }}>
            Aggregating income, expenses, monthly trends, and category totals
          </div>
        </div>
      ) : (
        <>
          {/* 1. Reports Dashboard KPI Cards */}
          <div className="reports-kpi-grid">
            <div className="reports-card" style={{ borderTop: '2px solid rgba(34, 197, 94, 0.5)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', fontWeight: 600 }}>Total Income</span>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '10px',
                    display: 'grid',
                    placeItems: 'center',
                    background: 'rgba(34, 197, 94, 0.14)',
                    color: 'var(--income)'
                  }}
                >
                  <ArrowDownLeft size={18} />
                </div>
              </div>
              <div
                className="font-numeric"
                style={{ fontSize: 'clamp(1.35rem, 1.9vw, 1.8rem)', fontWeight: 800, color: 'var(--income)' }}
              >
                {formatCurrency(summary.totalIncome)}
              </div>
              <div style={{ marginTop: '8px', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                {summary.incomeCount} income transaction{summary.incomeCount === 1 ? '' : 's'}
              </div>
            </div>

            <div className="reports-card" style={{ borderTop: '2px solid rgba(239, 68, 68, 0.5)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', fontWeight: 600 }}>Total Expenses</span>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '10px',
                    display: 'grid',
                    placeItems: 'center',
                    background: 'rgba(239, 68, 68, 0.14)',
                    color: 'var(--expense)'
                  }}
                >
                  <ArrowUpRight size={18} />
                </div>
              </div>
              <div
                className="font-numeric"
                style={{ fontSize: 'clamp(1.35rem, 1.9vw, 1.8rem)', fontWeight: 800, color: 'var(--expense)' }}
              >
                {formatCurrency(summary.totalExpenses)}
              </div>
              <div style={{ marginTop: '8px', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                {summary.expenseCount} expense transaction{summary.expenseCount === 1 ? '' : 's'}
              </div>
            </div>

            <div className="reports-card" style={{ borderTop: '2px solid rgba(223, 167, 82, 0.6)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', fontWeight: 600 }}>Net Savings</span>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '10px',
                    display: 'grid',
                    placeItems: 'center',
                    background: 'rgba(223, 167, 82, 0.15)',
                    color: 'var(--gold-text)'
                  }}
                >
                  <PiggyBank size={18} />
                </div>
              </div>
              <div
                className="font-numeric"
                style={{
                  fontSize: 'clamp(1.35rem, 1.9vw, 1.8rem)',
                  fontWeight: 800,
                  color: savingsPositive ? '#F6C368' : '#F87171'
                }}
              >
                {formatCurrency(summary.netSavings)}
              </div>
              <div style={{ marginTop: '8px', fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                {savingsPositive ? <TrendingUp size={13} color="#34D399" /> : <TrendingDown size={13} color="#F87171" />}
                <span>{savingsPositive ? 'Surplus in selected period' : 'Expenses exceed income'}</span>
              </div>
            </div>

            <div className="reports-card" style={{ borderTop: '2px solid rgba(59, 130, 246, 0.5)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', fontWeight: 600 }}>Savings Rate</span>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '10px',
                    display: 'grid',
                    placeItems: 'center',
                    background: 'rgba(59, 130, 246, 0.14)',
                    color: '#60A5FA'
                  }}
                >
                  <Percent size={18} />
                </div>
              </div>
              <div
                className="font-numeric"
                style={{
                  fontSize: 'clamp(1.35rem, 1.9vw, 1.8rem)',
                  fontWeight: 800,
                  color: summary.savingsRate >= 20 ? '#34D399' : summary.savingsRate >= 0 ? '#F6C368' : '#F87171'
                }}
              >
                {Number(summary.savingsRate || 0).toFixed(1)}%
              </div>
              <div style={{ marginTop: '8px', height: '5px', borderRadius: '999px', background: 'var(--bg-muted)', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${Math.max(0, Math.min(100, Number(summary.savingsRate || 0)))}%`,
                    height: '100%',
                    borderRadius: '999px',
                    background: 'linear-gradient(90deg, #DFA752 0%, #22C55E 100%)',
                    transition: 'width 0.35s ease'
                  }}
                />
              </div>
            </div>
          </div>

          {/* Budget & Goals MongoDB Context Strip */}
          {(summary.budgetSummary?.monthsTracked > 0 || summary.goalsSummary?.totalGoals > 0) && (
            <div
              className="reports-card"
              style={{
                padding: '16px 22px',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '16px',
                borderColor: 'rgba(223, 167, 82, 0.22)'
              }}
            >
              {summary.budgetSummary?.monthsTracked > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <Wallet size={18} color="#DFA752" />
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    <strong style={{ color: 'var(--text-primary)' }}>Budget Utilization:</strong>{' '}
                    <span className="font-numeric">{formatCurrency(summary.totalExpenses)}</span> /{' '}
                    <span className="font-numeric">{formatCurrency(summary.budgetSummary.totalBudgetLimit)}</span>{' '}
                    <span style={{ color: 'var(--gold-text)', fontWeight: 700 }}>
                      ({Number(summary.budgetSummary.utilizationRate || 0).toFixed(1)}%)
                    </span>
                  </div>
                </div>
              )}

              {summary.goalsSummary?.totalGoals > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <Target size={18} color="#34D399" />
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    <strong style={{ color: 'var(--text-primary)' }}>
                      Goals ({summary.goalsSummary.totalGoals}):
                    </strong>{' '}
                    <span className="font-numeric">{formatCurrency(summary.goalsSummary.totalSaved)}</span> saved of{' '}
                    <span className="font-numeric">{formatCurrency(summary.goalsSummary.totalTarget)}</span>{' '}
                    <span style={{ color: 'var(--income)', fontWeight: 700 }}>
                      ({Number(summary.goalsSummary.progressPercent || 0).toFixed(1)}%)
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Empty state notice if no transactions in selected date range */}
          {!hasTransactions && (
            <div
              className="reports-card"
              style={{
                textAlign: 'center',
                padding: '32px 20px',
                borderColor: 'rgba(223, 167, 82, 0.25)'
              }}
            >
              <BarChart3 size={34} color="#DFA752" style={{ marginBottom: '10px' }} />
              <h3 style={{ margin: '0 0 6px', color: 'var(--text-primary)' }}>No transactions found for {activeDateRange.label}</h3>
              <p style={{ margin: '0 0 18px', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                Add income or expense transactions in Transactions, or switch to another date filter such as Last 3 Months or This Year.
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <Link to="/transactions" className="reports-btn reports-btn-gold" style={{ textDecoration: 'none' }}>
                  Go to Transactions
                </Link>
                {preset !== 'this_year' && (
                  <button type="button" className="reports-btn" onClick={() => handleSelectPreset('this_year')}>
                    View This Year
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 4. Interactive Charts Grid */}
          <div className="reports-charts-grid">
            {/* Chart 1: Income vs Expenses Bar Chart */}
            <div className="reports-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)' }}>Income vs Expenses</h3>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    {trendGranularity === 'day' ? 'Period comparison by day' : 'Monthly comparison'}
                  </span>
                </div>
                <BarChart3 size={18} color="#DFA752" />
              </div>

              <div style={{ width: '100%', height: '290px' }}>
                {trendList.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={trendList} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                      <XAxis dataKey="label" stroke={chartColors.axis} fontSize={11} tickLine={false} />
                      <YAxis
                        stroke={chartColors.axis}
                        fontSize={11}
                        tickLine={false}
                        tickFormatter={(v) => `₹${formatCompactNumber(v)}`}
                      />
                      <Tooltip content={<ChartTooltip />} />
                      <Legend wrapperStyle={{ fontSize: '12px', color: chartColors.legend }} />
                      <Bar dataKey="income" name="Income" fill={chartColors.income} radius={[6, 6, 0, 0]} maxBarSize={36} />
                      <Bar dataKey="expenses" name="Expenses" fill={chartColors.expense} radius={[6, 6, 0, 0]} maxBarSize={36} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div style={{ height: '100%', display: 'grid', placeItems: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                    No period comparison data available.
                  </div>
                )}
              </div>
            </div>

            {/* Chart 2: Monthly Financial Trend Line Chart */}
            <div className="reports-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)' }}>Monthly Financial Trend</h3>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    Month-wise Income, Expenses &amp; Net Savings
                  </span>
                </div>
                <TrendingUp size={18} color="#DFA752" />
              </div>

              <div style={{ width: '100%', height: '290px' }}>
                {monthlyList.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={monthlyList} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                      <XAxis dataKey="label" stroke={chartColors.axis} fontSize={11} tickLine={false} />
                      <YAxis
                        stroke={chartColors.axis}
                        fontSize={11}
                        tickLine={false}
                        tickFormatter={(v) => `₹${formatCompactNumber(v)}`}
                      />
                      <Tooltip content={<ChartTooltip />} />
                      <Legend wrapperStyle={{ fontSize: '12px', color: chartColors.legend }} />
                      <Line
                        type="monotone"
                        dataKey="income"
                        name="Income"
                        stroke={chartColors.income}
                        strokeWidth={2.5}
                        dot={{ r: 3.5 }}
                        activeDot={{ r: 6 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="expenses"
                        name="Expenses"
                        stroke={chartColors.expense}
                        strokeWidth={2.5}
                        dot={{ r: 3.5 }}
                        activeDot={{ r: 6 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="netSavings"
                        name="Net Savings"
                        stroke={chartColors.gold}
                        strokeWidth={2.5}
                        dot={{ r: 3.5 }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div style={{ height: '100%', display: 'grid', placeItems: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                    No monthly trend data available.
                  </div>
                )}
              </div>
            </div>

            {/* Chart 3: Expense Category Donut Chart */}
            <div className="reports-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)' }}>Expense Category Distribution</h3>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    {topCategory
                      ? `Top spend: ${topCategory.category} (${Number(topCategory.percentage || 0).toFixed(1)}%)`
                      : 'Spending share across categories'}
                  </span>
                </div>
                <PieChartIcon size={18} color="#DFA752" />
              </div>

              <div style={{ width: '100%', height: '290px' }}>
                {categoryList.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryList}
                        dataKey="amount"
                        nameKey="category"
                        cx="50%"
                        cy="48%"
                        innerRadius={62}
                        outerRadius={100}
                        paddingAngle={2}
                        stroke={chartColors.pieStroke}
                        strokeWidth={2}
                      >
                        {categoryList.map((entry, idx) => (
                          <Cell key={`cell-${entry.category}-${idx}`} fill={entry.color || chartColors.gold} />
                        ))}
                      </Pie>
                      <Tooltip content={<CategoryPieTooltip />} />
                      <Legend
                        wrapperStyle={{ fontSize: '11.5px', color: chartColors.legend }}
                        formatter={(value) => <span style={{ color: 'var(--text-secondary)' }}>{value}</span>}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div style={{ height: '100%', display: 'grid', placeItems: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                    No expense categories recorded for this period.
                  </div>
                )}
              </div>
            </div>

            {/* Chart 4: Savings Trend Chart */}
            <div className="reports-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)' }}>Savings Trend</h3>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    Net &amp; cumulative savings trajectory ({activeDateRange.label})
                  </span>
                </div>
                <PiggyBank size={18} color="#DFA752" />
              </div>

              <div style={{ width: '100%', height: '290px' }}>
                {trendList.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trendList} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                      <defs>
                        <linearGradient id="savingsGoldFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#DFA752" stopOpacity={0.45} />
                          <stop offset="95%" stopColor="#DFA752" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="netSavingsGreenFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#22C55E" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#22C55E" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                      <XAxis dataKey="label" stroke={chartColors.axis} fontSize={11} tickLine={false} />
                      <YAxis
                        stroke={chartColors.axis}
                        fontSize={11}
                        tickLine={false}
                        tickFormatter={(v) => `₹${formatCompactNumber(v)}`}
                      />
                      <Tooltip content={<ChartTooltip />} />
                      <Legend wrapperStyle={{ fontSize: '12px', color: chartColors.legend }} />
                      <Area
                        type="monotone"
                        dataKey="cumulativeSavings"
                        name="Cumulative Savings"
                        stroke={chartColors.gold}
                        strokeWidth={2.5}
                        fill="url(#savingsGoldFill)"
                      />
                      <Area
                        type="monotone"
                        dataKey="netSavings"
                        name="Period Net Savings"
                        stroke={chartColors.income}
                        strokeWidth={2}
                        fill="url(#netSavingsGreenFill)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div style={{ height: '100%', display: 'grid', placeItems: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                    No savings trend data available.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 2 & 3. Monthly Financial Reports + Expense Category Reports */}
          <div className="reports-split-grid">
            {/* Monthly Financial Summary & Trends */}
            <div className="reports-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text-primary)' }}>Monthly Financial Reports</h3>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    Month-wise income, expenses, savings &amp; savings rate
                  </span>
                </div>
                {currentMonthSummary && (
                  <div
                    style={{
                      padding: '6px 12px',
                      borderRadius: '10px',
                      background: 'rgba(223, 167, 82, 0.12)',
                      border: '1px solid rgba(223, 167, 82, 0.3)',
                      fontSize: '0.78rem',
                      color: 'var(--gold-text)',
                      fontWeight: 600
                    }}
                  >
                    Latest: {currentMonthSummary.label}
                  </div>
                )}
              </div>

              {/* Monthly Averages Strip */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: '10px',
                  marginBottom: '16px'
                }}
              >
                <div style={{ padding: '12px', borderRadius: '12px', background: 'var(--bg-muted)', border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Avg Monthly Income</div>
                  <div className="font-numeric" style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--income)', marginTop: '4px' }}>
                    {formatCurrency(monthlyAverages.avgMonthlyIncome)}
                  </div>
                </div>
                <div style={{ padding: '12px', borderRadius: '12px', background: 'var(--bg-muted)', border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Avg Monthly Expenses</div>
                  <div className="font-numeric" style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--expense)', marginTop: '4px' }}>
                    {formatCurrency(monthlyAverages.avgMonthlyExpenses)}
                  </div>
                </div>
                <div style={{ padding: '12px', borderRadius: '12px', background: 'var(--bg-muted)', border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Avg Monthly Savings</div>
                  <div className="font-numeric" style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--gold-text)', marginTop: '4px' }}>
                    {formatCurrency(monthlyAverages.avgMonthlySavings)}
                  </div>
                </div>
              </div>

              <div className="reports-table-wrap">
                <table className="reports-table">
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th style={{ textAlign: 'right' }}>Income</th>
                      <th style={{ textAlign: 'right' }}>Expenses</th>
                      <th style={{ textAlign: 'right' }}>Savings</th>
                      <th style={{ textAlign: 'right' }}>Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthlyList.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>
                          No monthly records available.
                        </td>
                      </tr>
                    ) : (
                      monthlyList.map((m) => (
                        <tr key={m.yearMonth}>
                          <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                            {m.label}
                            <span style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 400 }}>
                              {m.transactionCount} txn{m.transactionCount === 1 ? '' : 's'}
                            </span>
                          </td>
                          <td className="font-numeric" style={{ textAlign: 'right', color: 'var(--income)' }}>
                            {formatCurrency(m.income)}
                          </td>
                          <td className="font-numeric" style={{ textAlign: 'right', color: 'var(--expense)' }}>
                            {formatCurrency(m.expenses)}
                          </td>
                          <td
                            className="font-numeric"
                            style={{
                              textAlign: 'right',
                              fontWeight: 700,
                              color: m.netSavings >= 0 ? '#F6C368' : '#F87171'
                            }}
                          >
                            {formatCurrency(m.netSavings)}
                          </td>
                          <td className="font-numeric" style={{ textAlign: 'right', color: 'var(--text-secondary)' }}>
                            {Number(m.savingsRate || 0).toFixed(1)}%
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Expense Category Reports */}
            <div className="reports-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text-primary)' }}>Expense Category Reports</h3>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    Category-wise spending totals and share (%)
                  </span>
                </div>
                <span className="font-numeric" style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--gold-text)' }}>
                  {formatCurrency(reportData?.categories?.totalExpenses || 0)}
                </span>
              </div>

              {categoryList.length === 0 ? (
                <div style={{ padding: '28px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                  No expense categories recorded in {activeDateRange.label}.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {categoryList.map((cat) => (
                    <div
                      key={cat.category}
                      style={{
                        padding: '12px 14px',
                        borderRadius: '12px',
                        background: 'var(--bg-muted)',
                        border: '1px solid var(--border-color)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                          <span
                            style={{
                              width: '10px',
                              height: '10px',
                              borderRadius: '50%',
                              backgroundColor: cat.color || '#DFA752',
                              flexShrink: 0
                            }}
                          />
                          <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {cat.category}
                          </span>
                          <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                            ({cat.count})
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', flexShrink: 0 }}>
                          <span className="font-numeric" style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.92rem' }}>
                            {formatCurrency(cat.amount)}
                          </span>
                          <span
                            className="font-numeric"
                            style={{
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              color: 'var(--gold-text)',
                              minWidth: '46px',
                              textAlign: 'right'
                            }}
                          >
                            {Number(cat.percentage || 0).toFixed(1)}%
                          </span>
                        </div>
                      </div>

                      <div style={{ height: '6px', borderRadius: '999px', background: 'var(--bg-muted)', overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${Math.max(2, Math.min(100, Number(cat.percentage || 0)))}%`,
                            height: '100%',
                            borderRadius: '999px',
                            backgroundColor: cat.color || '#DFA752',
                            transition: 'width 0.35s ease'
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 5. Date-Filtered Transaction Details Table */}
          <div className="reports-card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '14px',
                marginBottom: '16px'
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
                  Transaction Details ({filteredTransactions.length})
                </h3>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Included in your CSV &amp; PDF exports for {activeDateRange.label}
                </span>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
                <div style={{ position: 'relative', minWidth: '200px' }}>
                  <Search
                    size={15}
                    color="#9CA3AF"
                    style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }}
                  />
                  <input
                    type="text"
                    value={txSearch}
                    onChange={(e) => setTxSearch(e.target.value)}
                    placeholder="Search description or category..."
                    style={{ padding: '8px 12px 8px 34px', fontSize: '0.83rem' }}
                  />
                </div>

                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Filter size={14} color="#DFA752" />
                  <select
                    value={txTypeFilter}
                    onChange={(e) => setTxTypeFilter(e.target.value)}
                    style={{ width: 'auto', padding: '8px 12px', fontSize: '0.83rem' }}
                  >
                    <option value="all">All Types</option>
                    <option value="income">Income Only</option>
                    <option value="expense">Expenses Only</option>
                  </select>
                </div>

                <select
                  value={txCategoryFilter}
                  onChange={(e) => setTxCategoryFilter(e.target.value)}
                  style={{ width: 'auto', padding: '8px 12px', fontSize: '0.83rem' }}
                >
                  <option value="all">All Categories</option>
                  {availableCategoriesForFilter.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="reports-table-wrap">
              <table className="reports-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '26px' }}>
                        No transactions match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    filteredTransactions.map((tx) => {
                      const isIncome = tx.type === 'income';
                      return (
                        <tr key={tx.id}>
                          <td style={{ whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>{formatDate(tx.date) || tx.date}</td>
                          <td>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '3px 9px',
                                borderRadius: '999px',
                                fontSize: '0.73rem',
                                fontWeight: 700,
                                background: isIncome ? 'rgba(34, 197, 94, 0.14)' : 'rgba(239, 68, 68, 0.14)',
                                color: isIncome ? '#34D399' : '#FCA5A5',
                                border: isIncome
                                  ? '1px solid rgba(34, 197, 94, 0.3)'
                                  : '1px solid rgba(239, 68, 68, 0.3)'
                              }}
                            >
                              {isIncome ? 'Income' : 'Expense'}
                            </span>
                          </td>
                          <td style={{ fontWeight: 600, color: 'var(--gold-text)' }}>{tx.category}</td>
                          <td style={{ color: 'var(--text-secondary)' }}>{tx.description || '—'}</td>
                          <td
                            className="font-numeric"
                            style={{
                              textAlign: 'right',
                              fontWeight: 700,
                              color: isIncome ? '#22C55E' : '#F87171',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {isIncome ? '+' : '-'}
                            {formatCurrency(tx.amount)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
