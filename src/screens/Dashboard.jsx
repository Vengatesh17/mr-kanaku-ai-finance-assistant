import React, { useState, useEffect, useMemo, useRef, useLayoutEffect } from 'react';
import ModalPortal from '../components/ModalPortal';
import { Link } from 'react-router-dom';
import {
  Plus,
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  Receipt,
  Home,
  ShoppingCart,
  Zap,
  Gift,
  TrendingUp,
  TrendingDown,
  Car,
  Film,
  HeartPulse,
  GraduationCap,
  Briefcase,
  CircleDollarSign,
  Layers,
  PieChart as PieChartIcon,
  Trash2,
  Pencil,
  X,
  Sparkles,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  PiggyBank
} from 'lucide-react';
import {
  Area,
  AreaChart,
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
import { transactionService } from '../services/transactionService';
import { budgetService } from '../services/budgetService';
import { useTheme } from '../context/ThemeContext';
import { formatCompactNumber, formatCurrency } from '../utils/formatters';
import AddTransactionModal from '../components/AddTransactionModal';
import AiIncomeBudgetModal from '../components/AiIncomeBudgetModal';
import FinancialHealthCard from '../components/FinancialHealthCard';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const NEEDS_KEYWORDS = [
  'food', 'dining', 'grocer', 'housing', 'rent', 'utilit', 'bill',
  'transport', 'fuel', 'commute', 'health', 'medical', 'educat', 'emi', 'insurance'
];

const pad2 = (n) => String(n).padStart(2, '0');
const toYearMonth = (year, monthIdx) => `${year}-${pad2(monthIdx + 1)}`;

const parseTxDate = (dateStr) => {
  if (!dateStr) return null;
  const parts = String(dateStr).split(/[-/T]/);
  if (parts.length < 2) return null;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parts.length >= 3 ? parseInt(parts[2], 10) : 1;
  if (!Number.isFinite(y) || !Number.isFinite(m)) return null;
  return { year: y, month: m - 1, day: Number.isFinite(d) ? d : 1, ym: `${y}-${pad2(m)}` };
};

const getCleanCategoryName = (category) => {
  if (!category) return 'Others';
  const c = category.toLowerCase();
  if (c.includes('housing') || c.includes('rent')) return 'Housing';
  if (c.includes('food') || c.includes('dining')) return 'Food';
  if (c.includes('utilit') || c.includes('bill')) return 'Utilities';
  if (c.includes('transport')) return 'Transport';
  if (c.includes('other')) return 'Others';
  if (c.includes('entertain')) return 'Entertainment';
  if (c.includes('health')) return 'Healthcare';
  if (c.includes('educat')) return 'Education';
  if (c.includes('shop')) return 'Shopping';
  if (c.includes('invest')) return 'Investments';
  if (c.includes('personal')) return 'Personal';
  return category;
};

const classifyBudgetGroup = (categoryName = '') => {
  const lower = categoryName.toLowerCase();
  if (lower.includes('invest') || lower.includes('saving')) return 'savings';
  if (NEEDS_KEYWORDS.some((kw) => lower.includes(kw))) return 'needs';
  return 'wants';
};

const getCategoryIcon = (category = '', type) => {
  if (type === 'income') {
    if (category.includes('Salary')) return Briefcase;
    if (category.includes('Freelance')) return Layers;
    if (category.includes('Business')) return CircleDollarSign;
    if (category.includes('Gift')) return Gift;
    return Wallet;
  }
  if (category.includes('Housing') || category.includes('Rent')) return Home;
  if (category.includes('Food') || category.includes('Dining')) return ShoppingCart;
  if (category.includes('Utilities') || category.includes('Bill')) return Zap;
  if (category.includes('Transportation') || category.includes('Transport')) return Car;
  if (category.includes('Entertainment')) return Film;
  if (category.includes('Healthcare') || category.includes('Health')) return HeartPulse;
  if (category.includes('Education')) return GraduationCap;
  return ShoppingCart;
};

const formatDateDisplay = (dateString) => {
  if (!dateString) return '';
  const parts = String(dateString).split('-');
  if (parts.length === 3) {
    const mIdx = parseInt(parts[1], 10) - 1;
    return `${parts[2]} ${SHORT_MONTHS[mIdx] || parts[1]} ${parts[0]}`;
  }
  return dateString;
};

function DashboardDynamicAmount({ amount, color = 'var(--text-primary)', minFontSize = 0.85 }) {
  const containerRef = useRef(null);
  const textRef = useRef(null);
  const formattedAmount = formatCurrency(amount);

  const getBaseSize = (str) => {
    if (str.length <= 10) return 'clamp(1.45rem, 2vw, 1.9rem)';
    if (str.length <= 14) return 'clamp(1.25rem, 1.6vw, 1.6rem)';
    if (str.length <= 18) return 'clamp(1.05rem, 1.3vw, 1.35rem)';
    return 'clamp(0.9rem, 1.1vw, 1.1rem)';
  };

  const [fontSize, setFontSize] = useState(() => getBaseSize(formattedAmount));

  useLayoutEffect(() => {
    const fit = () => {
      if (!containerRef.current || !textRef.current) return;
      const maxWidth = containerRef.current.clientWidth;
      if (maxWidth <= 0) return;

      const base = getBaseSize(formattedAmount);
      textRef.current.style.fontSize = base;
      const actualWidth = textRef.current.scrollWidth;
      if (actualWidth > maxWidth && actualWidth > 0) {
        const curPx = parseFloat(window.getComputedStyle(textRef.current).fontSize) || 16;
        const targetPx = Math.max(minFontSize * 16, Math.floor(curPx * ((maxWidth - 2) / actualWidth)));
        setFontSize(`${targetPx}px`);
      } else {
        setFontSize(base);
      }
    };

    fit();
    let ro;
    if (typeof window !== 'undefined' && window.ResizeObserver && containerRef.current) {
      ro = new ResizeObserver(fit);
      ro.observe(containerRef.current);
    }
    window.addEventListener('resize', fit);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [formattedAmount, minFontSize]);

  return (
    <div ref={containerRef} style={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>
      <h2
        ref={textRef}
        className="font-numeric"
        style={{
          fontSize,
          fontWeight: 800,
          color,
          margin: 0,
          lineHeight: 1.2,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis'
        }}
        title={formattedAmount}
      >
        {formattedAmount}
      </h2>
    </div>
  );
}

function DashboardChartTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div
      style={{
        background: 'var(--chart-tooltip-bg)',
        border: '1px solid var(--gold-border)',
        borderRadius: '10px',
        padding: '9px 12px',
        boxShadow: 'var(--shadow-dropdown)',
        minWidth: '155px'
      }}
    >
      {label && (
        <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--gold-text)', marginBottom: '5px', paddingBottom: '4px', borderBottom: '1px solid var(--border-color)' }}>
          {label}
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        {payload.map((entry, idx) => (
          <div key={`${entry.name}-${idx}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', fontSize: '0.78rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: entry.color || entry.payload?.color }} />
              {entry.name}
            </span>
            <strong className="font-numeric" style={{ color: 'var(--text-primary)' }}>
              {formatCurrency(entry.value || 0)}
            </strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function SpendingPieTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  return (
    <div
      style={{
        background: 'var(--chart-tooltip-bg)',
        border: '1px solid var(--gold-border)',
        borderRadius: '10px',
        padding: '9px 12px',
        boxShadow: 'var(--shadow-dropdown)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '3px' }}>
        <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: item.color }} />
        <strong style={{ color: 'var(--text-primary)', fontSize: '0.82rem' }}>{item.label}</strong>
      </div>
      <div className="font-numeric" style={{ color: 'var(--gold-text)', fontWeight: 700, fontSize: '0.88rem' }}>
        {formatCurrency(item.amount)}
      </div>
      <div style={{ color: 'var(--text-secondary)', fontSize: '0.74rem' }}>
        {item.percent}% of expenses
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === 'light';

  const chartPalette = useMemo(
    () => ({
      grid: isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.14)',
      axis: isLight ? '#64748B' : '#94A3B8',
      legend: isLight ? '#334155' : '#CBD5E1',
      income: isLight ? '#0F766E' : '#22C55E',
      expense: isLight ? '#B45309' : '#EF4444',
      gold: isLight ? '#A16207' : '#D4AF37',
      donutStroke: isLight ? '#FFFFFF' : '#151A23',
      categories: isLight
        ? ['#A16207', '#0F766E', '#B45309', '#475569', '#D4AF37', '#0D9488', '#78716C', '#64748B']
        : ['#D4AF37', '#22C55E', '#F59E0B', '#60A5FA', '#A78BFA', '#F472B6', '#38BDF8', '#94A3B8']
    }),
    [isLight]
  );

  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(() => now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(() => now.getMonth()); // 0-indexed
  const [transactions, setTransactions] = useState([]);
  const [spendingScope, setSpendingScope] = useState('selected_month');

  const selectedYearMonth = toYearMonth(selectedYear, selectedMonth);
  const [budgetData, setBudgetData] = useState(() => budgetService.getMonthlyBudget(selectedYearMonth));

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [incomeInput, setIncomeInput] = useState('');
  const [aiBudgetModalOpen, setAiBudgetModalOpen] = useState(false);
  const [aiToastMessage, setAiToastMessage] = useState('');
  const aiPlannerBtnRef = useRef(null);

  const refreshData = () => {
    try {
      setTransactions(transactionService.getTransactions() || []);
      setBudgetData(budgetService.getMonthlyBudget(selectedYearMonth));
    } catch (err) {
      console.error('Error refreshing dashboard data:', err);
    }
  };

  useEffect(() => {
    const initialYm = toYearMonth(now.getFullYear(), now.getMonth());
    const initialBudget = budgetService.getMonthlyBudget(initialYm);
    transactionService.ensureInitialized(initialYm, initialBudget?.monthlyIncome || 30000);
    setTransactions(transactionService.getTransactions() || []);
    setBudgetData(budgetService.getMonthlyBudget(selectedYearMonth));

    const unsubTx = transactionService.subscribe(() => {
      setTransactions(transactionService.getTransactions() || []);
    });
    const unsubBudget = budgetService.subscribe(() => {
      setBudgetData(budgetService.getMonthlyBudget(selectedYearMonth));
    });
    return () => {
      unsubTx();
      unsubBudget();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedYearMonth]);

  // Available years from current range + recorded transactions
  const availableYears = useMemo(() => {
    const currentY = new Date().getFullYear();
    const years = new Set([currentY - 2, currentY - 1, currentY, currentY + 1]);
    transactions.forEach((tx) => {
      const p = parseTxDate(tx.date);
      if (p) years.add(p.year);
    });
    return Array.from(years).sort((a, b) => a - b);
  }, [transactions]);

  const handleStepMonth = (delta) => {
    const next = new Date(selectedYear, selectedMonth + delta, 1);
    setSelectedYear(next.getFullYear());
    setSelectedMonth(next.getMonth());
  };

  // All derived financial metrics from REAL transactions & budget data
  const metrics = useMemo(() => {
    const prevDate = new Date(selectedYear, selectedMonth - 1, 1);
    const prevYm = toYearMonth(prevDate.getFullYear(), prevDate.getMonth());
    const prevLabel = `${SHORT_MONTHS[prevDate.getMonth()]} ${prevDate.getFullYear()}`;

    let totalIncomeAllTime = 0;
    let totalExpensesAllTime = 0;
    let monthIncome = 0;
    let monthExpenses = 0;
    let prevMonthIncome = 0;
    let prevMonthExpenses = 0;

    // 6-month trend window ending at selectedYearMonth
    const trendMonths = [];
    for (let i = 5; i >= 0; i -= 1) {
      const dt = new Date(selectedYear, selectedMonth - i, 1);
      trendMonths.push({
        ym: toYearMonth(dt.getFullYear(), dt.getMonth()),
        label: `${SHORT_MONTHS[dt.getMonth()]} ${String(dt.getFullYear()).slice(-2)}`,
        income: 0,
        expenses: 0
      });
    }
    const trendMap = new Map(trendMonths.map((m) => [m.ym, m]));

    // Spending overview map based on scope
    const categoryExpenseMap = {};
    let spendingTotal = 0;

    // Selected month expense map by category (for Budget Summary)
    const selectedMonthExpenseByCat = {};

    // Chronological transactions for cumulative balance sparkline
    const sortedAsc = [...transactions]
      .filter((tx) => tx && tx.date)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));

    const balanceByDate = new Map();
    let runningBalance = 0;

    sortedAsc.forEach((tx) => {
      const amount = parseFloat(tx.amount) || 0;
      const isIncome = tx.type === 'income';
      const parsed = parseTxDate(tx.date);

      runningBalance += isIncome ? amount : -amount;
      if (parsed && parsed.ym <= selectedYearMonth) {
        balanceByDate.set(tx.date, runningBalance);
      }

      if (isIncome) totalIncomeAllTime += amount;
      else totalExpensesAllTime += amount;

      if (parsed) {
        if (parsed.ym === selectedYearMonth) {
          if (isIncome) monthIncome += amount;
          else {
            monthExpenses += amount;
            const cat = tx.category || 'Other Expense';
            selectedMonthExpenseByCat[cat] = (selectedMonthExpenseByCat[cat] || 0) + amount;
          }
        }
        if (parsed.ym === prevYm) {
          if (isIncome) prevMonthIncome += amount;
          else prevMonthExpenses += amount;
        }
        const bucket = trendMap.get(parsed.ym);
        if (bucket) {
          if (isIncome) bucket.income += amount;
          else bucket.expenses += amount;
        }

        // Spending Overview scope filter
        const matchesSpendingScope =
          spendingScope === 'selected_month'
            ? parsed.ym === selectedYearMonth
            : spendingScope === 'last_month'
            ? parsed.ym === prevYm
            : spendingScope === 'this_year'
            ? parsed.year === selectedYear
            : true;

        if (!isIncome && matchesSpendingScope) {
          const cat = tx.category || 'Other Expense';
          categoryExpenseMap[cat] = (categoryExpenseMap[cat] || 0) + amount;
          spendingTotal += amount;
        }
      }
    });

    const totalBalance = totalIncomeAllTime - totalExpensesAllTime;

    const balanceTrendPoints = Array.from(balanceByDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([date, balance]) => ({
        date,
        label: formatDateDisplay(date),
        balance
      }));

    // Only show percentage change when prior month actually has recorded data > 0
    const incomeChangePct =
      prevMonthIncome > 0 ? ((monthIncome - prevMonthIncome) / prevMonthIncome) * 100 : null;
    const expenseChangePct =
      prevMonthExpenses > 0 ? ((monthExpenses - prevMonthExpenses) / prevMonthExpenses) * 100 : null;

    const hasTrendData = trendMonths.some((m) => m.income > 0 || m.expenses > 0);

    const categoryBreakdown = Object.entries(categoryExpenseMap)
      .map(([category, amount]) => ({
        category,
        label: getCleanCategoryName(category),
        amount,
        percent: spendingTotal > 0 ? Math.round((amount / spendingTotal) * 100) : 0
      }))
      .sort((a, b) => b.amount - a.amount)
      .map((item, idx) => ({
        ...item,
        color: chartPalette.categories[idx % chartPalette.categories.length]
      }));

    // 5 most recent transactions
    const recentTransactions = [...transactions]
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
      .slice(0, 5);

    // Budget Summary (Needs / Wants / Savings) from actual budgetData & expenses
    const categories = budgetData?.categories || [];
    const totalBudgetLimit = categories.reduce((s, c) => s + (parseFloat(c.budget) || 0), 0);

    let needsAllocated = 0;
    let wantsAllocated = 0;
    let savingsAllocated = 0;

    categories.forEach((c) => {
      const amt = parseFloat(c.budget) || 0;
      const group = classifyBudgetGroup(c.name);
      if (group === 'needs') needsAllocated += amt;
      else if (group === 'savings') savingsAllocated += amt;
      else wantsAllocated += amt;
    });

    const budgetBaseIncome = monthIncome > 0 ? monthIncome : (parseFloat(budgetData?.monthlyIncome) || 0);
    if (savingsAllocated === 0 && budgetBaseIncome > needsAllocated + wantsAllocated) {
      savingsAllocated = budgetBaseIncome - needsAllocated - wantsAllocated;
    }

    let needsUsed = 0;
    let wantsUsed = 0;
    let investUsed = 0;

    Object.entries(selectedMonthExpenseByCat).forEach(([catName, amt]) => {
      const group = classifyBudgetGroup(catName);
      if (group === 'needs') needsUsed += amt;
      else if (group === 'savings') investUsed += amt;
      else wantsUsed += amt;
    });

    const netMonthSavings = Math.max(0, monthIncome - monthExpenses) + investUsed;

    return {
      totalBalance,
      balanceTrendPoints,
      monthIncome,
      monthExpenses,
      prevMonthIncome,
      prevMonthExpenses,
      prevLabel,
      incomeChangePct,
      expenseChangePct,
      trendMonths,
      hasTrendData,
      spendingTotal,
      categoryBreakdown,
      recentTransactions,
      totalBudgetLimit,
      analyzedIncome: monthIncome > 0 ? monthIncome : (parseFloat(budgetData?.monthlyIncome) || 0),
      budgetSummary: [
        {
          id: 'needs',
          label: 'Needs',
          allocated: needsAllocated,
          used: needsUsed,
          color: chartPalette.income,
          bg: 'var(--income-soft)'
        },
        {
          id: 'wants',
          label: 'Wants',
          allocated: wantsAllocated,
          used: wantsUsed,
          color: chartPalette.expense,
          bg: 'var(--expense-soft)'
        },
        {
          id: 'savings',
          label: 'Savings',
          allocated: savingsAllocated,
          used: netMonthSavings,
          isSavings: true,
          color: chartPalette.gold,
          bg: 'var(--savings-soft)'
        }
      ]
    };
  }, [transactions, selectedYear, selectedMonth, selectedYearMonth, spendingScope, budgetData, chartPalette]);

  const handleAiPlanSuccess = () => {
    refreshData();
    setAiToastMessage(`Recommended budget applied for ${MONTH_NAMES[selectedMonth]} ${selectedYear}.`);
    setTimeout(() => setAiToastMessage(''), 4000);
  };

  const handleOpenIncomeModal = () => {
    setIncomeInput(String(metrics.analyzedIncome || 0));
    setIncomeModalOpen(true);
  };

  const handleSaveIncome = (e) => {
    e.preventDefault();
    const val = parseFloat(incomeInput);
    if (!Number.isNaN(val) && val >= 0) {
      budgetService.updateMonthlyIncome(selectedYearMonth, val);
      transactionService.syncMonthlyIncomeTransaction(selectedYearMonth, val);
      refreshData();
      setIncomeModalOpen(false);
    }
  };

  const handleTransactionAdded = (tx) => {
    transactionService.addTransaction(tx);
    refreshData();
  };

  const handleDeleteTransaction = (id) => {
    if (window.confirm('Are you sure you want to delete this transaction?')) {
      transactionService.deleteTransaction(id);
      refreshData();
    }
  };

  const budgetUtilizationPct =
    metrics.totalBudgetLimit > 0
      ? Math.round((metrics.monthExpenses / metrics.totalBudgetLimit) * 100)
      : null;

  const selectedMonthLabel = `${MONTH_NAMES[selectedMonth]} ${selectedYear}`;

  return (
    <div className="container page-container animate-fade-in">
      {/* Top Header with Month & Year Selector */}
      <div
        className="flex justify-between items-center"
        style={{ flexWrap: 'wrap', gap: '16px', marginBottom: '22px' }}
      >
        <div style={{ minWidth: 0 }}>
          <h2 style={{ fontSize: 'clamp(1.5rem, 2.4vw, 1.95rem)', margin: 0, marginBottom: '4px', color: 'var(--text-primary)' }}>
            Dashboard
          </h2>
          <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
            Financial overview for {selectedMonthLabel}
          </p>
        </div>

        <div className="dashboard-header-actions">
          {/* Month / Year Selector */}
          <div className="dashboard-period-controls">
            <button
              type="button"
              onClick={() => handleStepMonth(-1)}
              className="btn btn-secondary"
              style={{ padding: '8px 10px', height: '38px' }}
              aria-label="Previous month"
            >
              <ChevronLeft size={16} />
            </button>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Calendar size={15} color="var(--gold-text)" />
              <select
                aria-label="Select month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="dashboard-select-compact"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Select year"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="dashboard-select-compact"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => handleStepMonth(1)}
              className="btn btn-secondary"
              style={{ padding: '8px 10px', height: '38px' }}
              aria-label="Next month"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <button
            ref={aiPlannerBtnRef}
            type="button"
            onClick={() => setAiBudgetModalOpen(true)}
            className="btn btn-secondary"
            style={{
              height: '38px',
              padding: '0 15px',
              borderColor: 'var(--gold-border)',
              color: 'var(--gold-text)'
            }}
          >
            <Sparkles size={15} /> AI Budget Planner
          </button>

          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="btn btn-primary"
            style={{ height: '38px', padding: '0 18px' }}
          >
            <Plus size={17} /> Add Transaction
          </button>
        </div>
      </div>

      {/* Financial Summary Cards (moved directly below heading) */}
      <div className="dashboard-kpi-grid">
        {/* Total Balance + Real Trend Sparkline */}
        <div
          className="glass glass-card"
          style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '190px', padding: '20px 22px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            <h3 style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', fontWeight: 600, margin: 0 }}>
              Total Balance
            </h3>
            <div style={{ background: 'var(--savings-soft)', border: '1px solid var(--savings-border)', width: '34px', height: '34px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Wallet size={16} color="var(--savings)" />
            </div>
          </div>

          <div style={{ margin: '10px 0 8px' }}>
            <DashboardDynamicAmount
              amount={metrics.totalBalance}
              color={metrics.totalBalance < 0 ? 'var(--error)' : 'var(--text-primary)'}
            />
          </div>

          <div style={{ width: '100%', height: '54px' }}>
            {metrics.balanceTrendPoints.length >= 2 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.balanceTrendPoints} margin={{ top: 4, right: 2, left: 2, bottom: 0 }}>
                  <defs>
                    <linearGradient id="dashBalFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={chartPalette.gold} stopOpacity={0.28} />
                      <stop offset="95%" stopColor={chartPalette.gold} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <Tooltip content={<DashboardChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="balance"
                    name="Balance"
                    stroke={chartPalette.gold}
                    strokeWidth={2}
                    fill="url(#dashBalFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ fontSize: '0.77rem', color: 'var(--text-muted)', paddingTop: '14px' }}>
                Add transactions on more dates to view balance trend.
              </div>
            )}
          </div>
        </div>

        {/* Monthly Income + Previous Month Comparison */}
        <div
          className="glass glass-card"
          style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '190px', padding: '20px 22px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', minWidth: 0 }}>
              <h3 style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', fontWeight: 600, margin: 0 }}>
                Monthly Income
              </h3>
              <button
                type="button"
                onClick={handleOpenIncomeModal}
                title="Edit Monthly Income"
                style={{
                  background: 'var(--gold-soft)',
                  border: '1px solid var(--gold-border)',
                  borderRadius: '6px',
                  color: 'var(--gold-text)',
                  padding: '2px 7px',
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px'
                }}
              >
                <Pencil size={10} /> Edit
              </button>
            </div>
            <div style={{ background: 'var(--income-soft)', border: '1px solid var(--income-border)', width: '34px', height: '34px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <ArrowDownLeft size={16} color="var(--income)" />
            </div>
          </div>

          <div style={{ margin: '10px 0 8px' }}>
            <DashboardDynamicAmount amount={metrics.monthIncome} color="var(--income)" />
          </div>

          <div>
            <div style={{ width: '100%', height: '5px', backgroundColor: 'var(--progress-track)', borderRadius: '999px', overflow: 'hidden', marginBottom: '8px' }}>
              <div style={{ width: metrics.monthIncome > 0 ? '100%' : '0%', height: '100%', backgroundColor: 'var(--income)', borderRadius: '999px' }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '0.78rem' }}>
              {metrics.incomeChangePct !== null ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600, color: metrics.incomeChangePct >= 0 ? 'var(--income)' : 'var(--expense)' }}>
                  {metrics.incomeChangePct >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                  {metrics.incomeChangePct >= 0 ? '+' : ''}
                  {metrics.incomeChangePct.toFixed(1)}% vs {metrics.prevLabel}
                </span>
              ) : (
                <span style={{ color: 'var(--text-muted)' }}>No prior month income to compare</span>
              )}
              <Link to="/budgets" style={{ color: 'var(--gold-text)', textDecoration: 'none', fontWeight: 600, whiteSpace: 'nowrap' }}>
                Planner →
              </Link>
            </div>
          </div>
        </div>

        {/* Monthly Expenses + Prior Month Comparison + Actual Budget Limit Progress */}
        <div
          className="glass glass-card"
          style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '190px', padding: '20px 22px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <h3 style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', fontWeight: 600, margin: 0 }}>
              Monthly Expenses
            </h3>
            <div style={{ background: 'var(--expense-soft)', border: '1px solid var(--expense-border)', width: '34px', height: '34px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <ArrowUpRight size={16} color="var(--expense)" />
            </div>
          </div>

          <div style={{ margin: '10px 0 8px' }}>
            <DashboardDynamicAmount
              amount={metrics.monthExpenses}
              color={metrics.monthExpenses > 0 ? 'var(--expense)' : 'var(--text-primary)'}
            />
          </div>

          <div>
            <div style={{ width: '100%', height: '5px', backgroundColor: 'var(--progress-track)', borderRadius: '999px', overflow: 'hidden', marginBottom: '8px' }}>
              <div
                style={{
                  width: `${budgetUtilizationPct !== null ? Math.min(100, budgetUtilizationPct) : 0}%`,
                  height: '100%',
                  backgroundColor:
                    budgetUtilizationPct !== null && budgetUtilizationPct > 100
                      ? 'var(--error)'
                      : 'var(--expense)',
                  borderRadius: '999px',
                  transition: 'width 0.35s ease'
                }}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '0.78rem', flexWrap: 'wrap' }}>
              <span style={{ color: 'var(--text-secondary)' }}>
                {budgetUtilizationPct !== null
                  ? `${budgetUtilizationPct}% of ${formatCurrency(metrics.totalBudgetLimit, 0)} budget`
                  : 'No budget limit set'}
              </span>
              {metrics.expenseChangePct !== null ? (
                <span style={{ fontWeight: 600, color: metrics.expenseChangePct <= 0 ? 'var(--income)' : 'var(--expense)' }}>
                  {metrics.expenseChangePct >= 0 ? '+' : ''}
                  {metrics.expenseChangePct.toFixed(1)}% vs {SHORT_MONTHS[new Date(selectedYear, selectedMonth - 1, 1).getMonth()]}
                </span>
              ) : (
                <span style={{ color: 'var(--text-muted)' }}>No prior data</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Compact Financial Health Score Card (Phase 3 Step 2) */}
      <div style={{ marginBottom: '24px' }}>
        <FinancialHealthCard
          year={selectedYear}
          month={selectedMonth + 1}
          monthLabel={selectedMonthLabel}
        />
      </div>

      {/* Charts Row: 6-Month Trend Line Chart + Spending Overview Donut */}
      <div className="dashboard-two-col-grid">
        {/* Monthly Trend Line Chart (Previous 6 Months) */}
        <div className="glass glass-card" style={{ display: 'flex', flexDirection: 'column', minHeight: '360px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '16px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Monthly Trend
              </h3>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Income vs Expenses (previous 6 months ending {SHORT_MONTHS[selectedMonth]} {selectedYear})
              </span>
            </div>
            <TrendingUp size={18} color="var(--gold-text)" />
          </div>

          <div style={{ width: '100%', height: '265px', flex: 1 }}>
            {metrics.hasTrendData ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={metrics.trendMonths} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartPalette.grid} />
                  <XAxis dataKey="label" stroke={chartPalette.axis} fontSize={11} tickLine={false} />
                  <YAxis
                    stroke={chartPalette.axis}
                    fontSize={11}
                    tickLine={false}
                    tickFormatter={(v) => `₹${formatCompactNumber(v)}`}
                  />
                  <Tooltip content={<DashboardChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '12px', color: chartPalette.legend }} />
                  <Line
                    type="monotone"
                    dataKey="income"
                    name="Income"
                    stroke={chartPalette.income}
                    strokeWidth={2.5}
                    dot={{ r: 3.5 }}
                    activeDot={{ r: 6 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="expenses"
                    name="Expenses"
                    stroke={chartPalette.expense}
                    strokeWidth={2.5}
                    dot={{ r: 3.5 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.88rem', border: '1px dashed var(--border-color)', borderRadius: '12px' }}>
                No income or expense history in the last 6 months.
              </div>
            )}
          </div>
        </div>

        {/* Spending Overview Donut Chart */}
        <div className="glass glass-card" style={{ display: 'flex', flexDirection: 'column', minHeight: '360px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Spending Overview
              </h3>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Category breakdown &amp; shares
              </span>
            </div>

            <select
              aria-label="Spending overview period"
              value={spendingScope}
              onChange={(e) => setSpendingScope(e.target.value)}
              className="dashboard-select-compact"
            >
              <option value="selected_month">{SHORT_MONTHS[selectedMonth]} {selectedYear}</option>
              <option value="last_month">Previous Month</option>
              <option value="this_year">Year {selectedYear}</option>
              <option value="all_time">All Time</option>
            </select>
          </div>

          {metrics.categoryBreakdown.length === 0 || metrics.spendingTotal <= 0 ? (
            <div style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '32px 16px',
              textAlign: 'center',
              border: '1px dashed var(--border-color)',
              borderRadius: '12px'
            }}>
              <PieChartIcon size={40} color="var(--gold-text)" style={{ opacity: 0.45, marginBottom: '10px' }} />
              <p style={{ margin: '0 0 12px', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                No expenses recorded for this period.
              </p>
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="btn btn-secondary"
                style={{ padding: '7px 14px', fontSize: '0.83rem' }}
              >
                <Plus size={14} /> Add Expense
              </button>
            </div>
          ) : (
            <div className="dashboard-spending-body">
              <div className="dashboard-spending-donut-wrap" style={{ position: 'relative', width: '185px', height: '185px', flexShrink: 0 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={metrics.categoryBreakdown}
                      dataKey="amount"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={82}
                      paddingAngle={2}
                      stroke={chartPalette.donutStroke}
                      strokeWidth={2}
                    >
                      {metrics.categoryBreakdown.map((item) => (
                        <Cell key={item.category} fill={item.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<SpendingPieTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    pointerEvents: 'none',
                    padding: '0 30px',
                    textAlign: 'center'
                  }}
                >
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Total</span>
                  <span className="font-numeric" style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    ₹{formatCompactNumber(metrics.spendingTotal)}
                  </span>
                </div>
              </div>

              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '230px', overflowY: 'auto' }}>
                {metrics.categoryBreakdown.map((item) => (
                  <div
                    key={item.category}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(0, 1fr) auto auto',
                      alignItems: 'center',
                      gap: '10px',
                      fontSize: '0.86rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: item.color, flexShrink: 0 }} />
                      <span style={{ color: 'var(--text-primary)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.label}
                      </span>
                    </div>
                    <span className="font-numeric" style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                      {item.percent}%
                    </span>
                    <span className="font-numeric" style={{ color: 'var(--text-primary)', fontWeight: 700, textAlign: 'right' }}>
                      {formatCurrency(item.amount, 0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Budget Summary + Recent Transactions (5 Latest) */}
      <div className="dashboard-two-col-grid">
        {/* Budget Summary (Needs / Wants / Savings) */}
        <div className="glass glass-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Budget Summary
              </h3>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Needs, Wants &amp; Savings for {SHORT_MONTHS[selectedMonth]} {selectedYear}
              </span>
            </div>
            <Link
              to="/budgets"
              className="btn btn-secondary"
              style={{ padding: '7px 14px', fontSize: '0.83rem', textDecoration: 'none' }}
            >
              Manage Budget <ArrowRight size={14} />
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {metrics.budgetSummary.map((bucket) => {
              const pct = bucket.allocated > 0 ? Math.round((bucket.used / bucket.allocated) * 100) : 0;
              const barWidth = Math.min(100, Math.max(0, pct));
              const isOver = !bucket.isSavings && bucket.allocated > 0 && bucket.used > bucket.allocated;

              return (
                <div
                  key={bucket.id}
                  style={{
                    padding: '14px 16px',
                    borderRadius: '12px',
                    background: 'var(--bg-card-subtle)',
                    border: '1px solid var(--border-color)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '8px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                      <span
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '8px',
                          background: bucket.bg,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: bucket.color
                        }}
                      >
                        {bucket.id === 'savings' ? <PiggyBank size={15} /> : bucket.id === 'needs' ? <Home size={15} /> : <ShoppingCart size={15} />}
                      </span>
                      <strong style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                        {bucket.label}
                      </strong>
                    </div>

                    <div className="font-numeric" style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      <strong style={{ color: isOver ? 'var(--error)' : 'var(--text-primary)' }}>
                        {formatCurrency(bucket.used, 0)}
                      </strong>{' '}
                      / {formatCurrency(bucket.allocated, 0)}
                      {bucket.allocated > 0 && (
                        <span style={{ marginLeft: '8px', fontWeight: 700, color: isOver ? 'var(--error)' : bucket.color }}>
                          ({pct}%)
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ width: '100%', height: '7px', backgroundColor: 'var(--progress-track)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${barWidth}%`,
                        height: '100%',
                        borderRadius: '999px',
                        backgroundColor: isOver ? 'var(--error)' : bucket.color,
                        transition: 'width 0.35s ease'
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Transactions (5 Most Recent) */}
        <div className="glass glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Recent Transactions
              </h3>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Latest {Math.min(5, metrics.recentTransactions.length)} of {transactions.length} recorded
              </span>
            </div>
            <Link
              to="/transactions"
              className="btn btn-secondary"
              style={{ padding: '7px 14px', fontSize: '0.83rem', textDecoration: 'none' }}
            >
              View All <ArrowRight size={14} />
            </Link>
          </div>

          {metrics.recentTransactions.length === 0 ? (
            <div style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '36px 16px',
              textAlign: 'center',
              border: '1px dashed var(--border-color)',
              borderRadius: '12px'
            }}>
              <Receipt size={38} color="var(--gold-text)" style={{ opacity: 0.45, marginBottom: '10px' }} />
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                No transactions recorded yet.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {metrics.recentTransactions.map((t) => {
                const isIncome = t.type === 'income';
                const Icon = getCategoryIcon(t.category, t.type);

                return (
                  <div
                    key={t.id}
                    className="transaction-card-row"
                    style={{ padding: '12px 14px' }}
                  >
                    <div className="transaction-left">
                      <div
                        className="transaction-icon-box"
                        style={{
                          width: '38px',
                          height: '38px',
                          background: isIncome ? 'var(--income-soft)' : 'var(--expense-soft)',
                          border: `1px solid ${isIncome ? 'var(--income-border)' : 'var(--expense-border)'}`
                        }}
                      >
                        <Icon size={17} color={isIncome ? 'var(--income)' : 'var(--expense)'} />
                      </div>
                      <div className="transaction-details">
                        <div className="transaction-name">{t.description || t.category}</div>
                        <div className="transaction-meta-text">
                          {formatDateDisplay(t.date)} • {t.category}
                        </div>
                      </div>
                    </div>

                    <div className="transaction-right" style={{ gap: '10px' }}>
                      <div
                        className="transaction-amount-value font-numeric"
                        style={{ color: isIncome ? 'var(--income)' : 'var(--expense)' }}
                      >
                        {isIncome ? '+' : '-'}
                        {formatCurrency(t.amount)}
                      </div>
                      <button
                        type="button"
                        className="transaction-delete-btn"
                        onClick={() => handleDeleteTransaction(t.id)}
                        title="Delete transaction"
                        aria-label="Delete transaction"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Add Transaction Modal */}
      <AddTransactionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onTransactionAdded={handleTransactionAdded}
      />

      {/* Edit Monthly Income Modal */}
      {incomeModalOpen && (
        <ModalPortal>
        <div
          className="modal-overlay"
          onClick={() => setIncomeModalOpen(false)}
        >
          <div
            className="modal-content"
            style={{ width: '100%', maxWidth: '440px', padding: '24px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  background: 'var(--income-soft)',
                  border: '1px solid var(--income-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <ArrowDownLeft size={18} color="var(--income)" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Edit Monthly Income
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    Update income for {selectedMonthLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIncomeModalOpen(false)}
                className="transaction-action-btn"
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveIncome}>
              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Monthly Income Amount (₹)
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <span style={{ position: 'absolute', left: '14px', color: 'var(--gold-text)', fontWeight: 700, fontSize: '1.05rem' }}>
                    ₹
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={incomeInput}
                    onChange={(e) => setIncomeInput(e.target.value)}
                    placeholder="e.g. 30000"
                    autoFocus
                    required
                    style={{ paddingLeft: '34px', fontSize: '1.05rem', fontWeight: 600 }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: '22px' }}>
                <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '8px', fontWeight: 500 }}>
                  Quick select:
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {[20000, 30000, 50000, 75000, 100000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setIncomeInput(preset.toString())}
                      style={{
                        background: incomeInput === preset.toString() ? 'var(--gold-soft)' : 'var(--bg-muted)',
                        border: `1px solid ${incomeInput === preset.toString() ? 'var(--gold)' : 'var(--border-color)'}`,
                        borderRadius: '6px',
                        color: incomeInput === preset.toString() ? 'var(--gold-text)' : 'var(--text-secondary)',
                        padding: '5px 10px',
                        fontSize: '0.76rem',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      ₹{preset.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setIncomeModalOpen(false)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Income
                </button>
              </div>
            </form>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* Monthly Income Advisor Modal */}
      <AiIncomeBudgetModal
        isOpen={aiBudgetModalOpen}
        onClose={() => setAiBudgetModalOpen(false)}
        yearMonth={selectedYearMonth}
        monthLabel={selectedMonthLabel}
        recordedIncome={metrics.monthIncome}
        hasRecordedIncome={metrics.monthIncome > 0}
        initialIncome={metrics.monthIncome}
        onApplySuccess={handleAiPlanSuccess}
        triggerRef={aiPlannerBtnRef}
      />

      {/* Toast Notification */}
      {aiToastMessage && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--gold)',
            borderRadius: '14px',
            padding: '14px 18px',
            boxShadow: 'var(--shadow-dropdown)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            zIndex: 9999,
            animation: 'fadeIn 0.25s ease'
          }}
        >
          <Sparkles size={17} color="var(--gold-text)" />
          <div>
            <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block' }}>
              Budget Plan Applied
            </span>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0 }}>
              {aiToastMessage}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
