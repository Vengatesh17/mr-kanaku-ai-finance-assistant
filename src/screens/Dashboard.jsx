import React, { useState, useEffect, useRef } from 'react';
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
  ChevronDown,
  Pencil,
  X,
  Sparkles
} from 'lucide-react';
import { transactionService } from '../services/transactionService';
import { budgetService } from '../services/budgetService';
import AddTransactionModal from '../components/AddTransactionModal';
import AiAdvisorLogo from '../components/AiAdvisorLogo';
import AiIncomeBudgetModal from '../components/AiIncomeBudgetModal';

function DashboardDynamicAmount({ 
  amount, 
  color = 'var(--text-primary)', 
  maxFontSize = 2.2, 
  minFontSize = 0.72 
}) {
  const containerRef = React.useRef(null);
  const textRef = React.useRef(null);

  const formatVal = (val) => {
    const num = parseFloat(val) || 0;
    const absVal = Math.abs(num);
    const formatted = absVal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return num < 0 ? `-₹${formatted}` : `₹${formatted}`;
  };

  const formattedAmount = formatVal(amount);

  // Compute adaptive base CSS clamp font size according to string length
  const getAdaptiveBaseFontSize = (str) => {
    const len = str.length;
    if (len <= 8) return 'clamp(1.65rem, 2.2vw, 2.15rem)';     // e.g. ₹0.00, ₹500.00
    if (len <= 11) return 'clamp(1.42rem, 1.9vw, 1.82rem)';   // e.g. ₹10,000.00
    if (len <= 14) return 'clamp(1.22rem, 1.6vw, 1.52rem)';   // e.g. ₹1,00,000.00
    if (len <= 18) return 'clamp(1.02rem, 1.3vw, 1.28rem)';   // e.g. ₹10,00,00,000.00
    if (len <= 23) return 'clamp(0.82rem, 1.05vw, 1.05rem)';  // e.g. ₹3,00,00,00,00,000.00
    return 'clamp(0.7rem, 0.88vw, 0.88rem)';                  // Extreme lengths
  };

  const [dynamicFontSize, setDynamicFontSize] = React.useState(() => getAdaptiveBaseFontSize(formattedAmount));

  // Dynamic measuring & auto-fitting via ResizeObserver and useLayoutEffect
  React.useLayoutEffect(() => {
    const autoFitText = () => {
      if (!containerRef.current || !textRef.current) return;
      const containerWidth = containerRef.current.clientWidth;
      if (containerWidth <= 0) return;

      const baseClamp = getAdaptiveBaseFontSize(formattedAmount);
      textRef.current.style.fontSize = baseClamp;

      // Check if rendered text overflows container width
      const currentScrollWidth = textRef.current.scrollWidth;
      const currentOffsetWidth = textRef.current.offsetWidth;
      const effectiveTextWidth = Math.max(currentScrollWidth, currentOffsetWidth);

      if (effectiveTextWidth > containerWidth && effectiveTextWidth > 0) {
        // Calculate exact scale factor needed to guarantee 100% containment
        const computedStyle = window.getComputedStyle(textRef.current);
        const currentPx = parseFloat(computedStyle.fontSize) || 16;
        const targetPx = Math.max(minFontSize * 16, Math.floor(currentPx * ((containerWidth - 2) / effectiveTextWidth)));
        setDynamicFontSize(`${targetPx}px`);
      } else {
        setDynamicFontSize(baseClamp);
      }
    };

    autoFitText();

    let resizeObserver;
    if (typeof window !== 'undefined' && window.ResizeObserver && containerRef.current) {
      resizeObserver = new ResizeObserver(() => autoFitText());
      resizeObserver.observe(containerRef.current);
    }
    window.addEventListener('resize', autoFitText);

    return () => {
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener('resize', autoFitText);
    };
  }, [formattedAmount, minFontSize]);

  return (
    <div 
      ref={containerRef} 
      style={{ 
        width: '100%', 
        maxWidth: '100%',
        minWidth: 0, 
        overflow: 'hidden', 
        margin: '6px 0',
        display: 'flex',
        alignItems: 'center',
        flex: '1 1 auto',
        boxSizing: 'border-box'
      }}
    >
      <h2
        ref={textRef}
        style={{
          fontSize: dynamicFontSize,
          fontWeight: 800,
          color,
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          fontVariantNumeric: 'tabular-nums',
          fontFeatureSettings: "'tnum' 1, 'cv01' 1, 'cv02' 1",
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          lineHeight: '1.2',
          margin: 0,
          width: '100%',
          maxWidth: '100%',
          minWidth: 0,
          display: 'block',
          letterSpacing: '-0.02em',
          boxSizing: 'border-box'
        }}
        title={formattedAmount}
      >
        {formattedAmount}
      </h2>
    </div>
  );
}

function DonutCenterAmount({ amount, color = '#F4CE64' }) {
  const formatVal = (val) => {
    const num = parseFloat(val) || 0;
    const absVal = Math.abs(num);
    const formatted = absVal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return num < 0 ? `-₹${formatted}` : `₹${formatted}`;
  };

  const formatted = formatVal(amount);

  // Auto-fit font size based on string length to strictly fit inside the donut hole
  let fontSize = '1.25rem';
  if (formatted.length > 22) {
    fontSize = '0.58rem';
  } else if (formatted.length > 18) {
    fontSize = '0.66rem';
  } else if (formatted.length > 14) {
    fontSize = '0.78rem';
  } else if (formatted.length > 11) {
    fontSize = '0.92rem';
  } else if (formatted.length > 8) {
    fontSize = '1.08rem';
  }

  return (
    <div 
      style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        textAlign: 'center',
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        width: '104px',
        maxWidth: '104px',
        padding: '0 2px',
        boxSizing: 'border-box'
      }}
      title={formatted}
    >
      <span 
        style={{ 
          fontSize: '0.75rem', 
          color: 'var(--text-secondary)', 
          fontWeight: 500, 
          letterSpacing: '0.2px',
          marginBottom: '1px'
        }}
      >
        Total
      </span>
      <span 
        style={{ 
          fontSize, 
          fontWeight: 800, 
          color,
          lineHeight: 1.15,
          letterSpacing: '-0.02em',
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          fontVariantNumeric: 'tabular-nums',
          fontFeatureSettings: "'tnum' 1, 'cv01' 1",
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          maxWidth: '100%',
          display: 'block'
        }}
      >
        {formatted}
      </span>
    </div>
  );
}

const PERIOD_OPTIONS = [
  { key: 'this_month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
  { key: 'this_year', label: 'This Year' },
  { key: 'all_time', label: 'All Time' }
];

const getCleanCategoryName = (category) => {
  if (!category) return 'Others';
  const c = category.toLowerCase();
  if (c.includes('housing') || c.includes('rent')) return 'Housing';
  if (c.includes('food') || c.includes('dining')) return 'Food';
  if (c.includes('utilit')) return 'Utilities';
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

export default function Dashboard() {
  const [selectedPeriod, setSelectedPeriod] = useState('this_month');
  const [isPeriodDropdownOpen, setIsPeriodDropdownOpen] = useState(false);
  const [hoveredCategory, setHoveredCategory] = useState(null);
  const periodDropdownRef = useRef(null);

  const now = new Date();
  const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [budgetData, setBudgetData] = useState(() => budgetService.getMonthlyBudget(currentYearMonth));

  const [financials, setFinancials] = useState({
    totalBalance: 0,
    monthlyIncome: 0,
    monthlyExpenses: 0,
    periodIncome: 0,
    periodExpenses: 0,
    categoryBreakdown: [],
    transactions: []
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [incomeInput, setIncomeInput] = useState('');
  const [aiBudgetModalOpen, setAiBudgetModalOpen] = useState(false);
  const [aiToastMessage, setAiToastMessage] = useState('');

  const handleAiPlanSuccess = () => {
    setBudgetData(budgetService.getMonthlyBudget(currentYearMonth));
    loadFinancialData(selectedPeriod);
    setAiToastMessage(`AI Recommended Budget successfully applied for ${new Date().toLocaleString('default', { month: 'long' })}!`);
    setTimeout(() => setAiToastMessage(''), 4000);
  };

  const handleOpenIncomeModal = () => {
    const currentVal = financials.monthlyIncome > 0 ? financials.monthlyIncome : (budgetData?.monthlyIncome || 30000);
    setIncomeInput(currentVal.toString());
    setIncomeModalOpen(true);
  };

  const handleSaveIncome = (e) => {
    e.preventDefault();
    const val = parseFloat(incomeInput);
    if (!isNaN(val) && val >= 0) {
      budgetService.updateMonthlyIncome(currentYearMonth, val);
      transactionService.syncMonthlyIncomeTransaction(currentYearMonth, val);
      setBudgetData(budgetService.getMonthlyBudget(currentYearMonth));
      loadFinancialData(selectedPeriod);
      setIncomeModalOpen(false);
    }
  };

  const loadFinancialData = (period = selectedPeriod) => {
    try {
      const data = transactionService.getFinancialSummary(undefined, period);
      if (data) {
        setFinancials(data);
      }
    } catch (err) {
      console.error('Error loading financial data:', err);
    }
  };

  useEffect(() => {
    transactionService.ensureInitialized(currentYearMonth, budgetData?.monthlyIncome || 30000);
    loadFinancialData(selectedPeriod);
    const updateBudget = () => {
      setBudgetData(budgetService.getMonthlyBudget(currentYearMonth));
    };
    updateBudget();

    const unsubscribeTx = transactionService.subscribe(() => {
      loadFinancialData(selectedPeriod);
    });
    const unsubscribeBudget = budgetService.subscribe(() => {
      updateBudget();
      loadFinancialData(selectedPeriod);
    });

    return () => {
      unsubscribeTx();
      unsubscribeBudget();
    };
  }, [selectedPeriod, currentYearMonth]);

  // Handle outside click for period dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (periodDropdownRef.current && !periodDropdownRef.current.contains(e.target)) {
        setIsPeriodDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleTransactionAdded = (tx) => {
    transactionService.addTransaction(tx);
    loadFinancialData(selectedPeriod);
  };

  const handleDeleteTransaction = (id) => {
    if (window.confirm('Are you sure you want to delete this transaction?')) {
      transactionService.deleteTransaction(id);
      loadFinancialData(selectedPeriod);
    }
  };

  const formatCurrency = (amount) => {
    const val = parseFloat(amount) || 0;
    const absVal = Math.abs(val);
    const formatted = absVal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return val < 0 ? `-₹${formatted}` : `₹${formatted}`;
  };

  const formatDateDisplay = (dateString) => {
    if (!dateString) return '';
    const parts = dateString.split('-');
    if (parts.length === 3) {
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    return dateString;
  };

  const getCategoryIcon = (category = '', type) => {
    if (type === 'income') {
      if (category.includes('Salary')) return Briefcase;
      if (category.includes('Freelance')) return Layers;
      if (category.includes('Business')) return CircleDollarSign;
      if (category.includes('Gift')) return Gift;
      return Wallet;
    }

    // Expense icons
    if (category.includes('Housing') || category.includes('Rent')) return Home;
    if (category.includes('Food') || category.includes('Dining')) return ShoppingCart;
    if (category.includes('Utilities')) return Zap;
    if (category.includes('Transportation')) return Car;
    if (category.includes('Entertainment')) return Film;
    if (category.includes('Healthcare')) return HeartPulse;
    if (category.includes('Education')) return GraduationCap;
    return ShoppingCart;
  };

  const currentPeriodLabel = PERIOD_OPTIONS.find(p => p.key === selectedPeriod)?.label || 'This Month';

  // SVG Donut chart calculation
  const totalSpendingAmount = (financials && financials.periodExpenses > 0) ? financials.periodExpenses : ((financials && financials.monthlyExpenses) || 0);
  const categoriesList = (financials && financials.categoryBreakdown) || [];

  const renderDonutChart = () => {
    if (!categoriesList || categoriesList.length === 0 || totalSpendingAmount <= 0) {
      return (
        <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%' }}>
          <circle
            cx="50"
            cy="50"
            r="37"
            fill="transparent"
            stroke="var(--border-color)"
            strokeWidth="13"
          />
        </svg>
      );
    }

    const radius = 37;
    const circumference = 2 * Math.PI * radius; // ~232.48
    let cumulativePercent = 0;

    return (
      <svg 
        viewBox="0 0 100 100" 
        style={{ 
          width: '100%', 
          height: '100%', 
          transform: 'rotate(-90deg)',
          filter: 'drop-shadow(0 4px 12px rgba(0, 0, 0, 0.35))'
        }}
      >
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="transparent"
          stroke="var(--border-color)"
          strokeWidth="13"
        />
        {categoriesList.map((item, index) => {
          const percent = (item.amount / totalSpendingAmount) * 100;
          const strokeLength = (percent / 100) * circumference;
          const strokeDasharray = `${strokeLength} ${circumference - strokeLength}`;
          const strokeDashoffset = -(cumulativePercent / 100) * circumference;
          cumulativePercent += percent;

          const isHovered = hoveredCategory === item.category;

          return (
            <circle
              key={index}
              cx="50"
              cy="50"
              r={radius}
              fill="transparent"
              stroke={item.color}
              strokeWidth={isHovered ? 15.5 : 13}
              strokeDasharray={strokeDasharray}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="butt"
              style={{
                transition: 'stroke-width 0.25s ease, opacity 0.25s ease',
                opacity: hoveredCategory && !isHovered ? 0.45 : 1,
                cursor: 'pointer'
              }}
              onMouseEnter={() => setHoveredCategory(item.category)}
              onMouseLeave={() => setHoveredCategory(null)}
            />
          );
        })}
      </svg>
    );
  };

  return (
    <div className="container page-container animate-fade-in">
      {/* Top Header */}
      <div className="flex justify-between items-center" style={{ flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
        <div style={{ minWidth: 0 }}>
          <h2 style={{ fontSize: 'clamp(1.5rem, 2.5vw, 2rem)', margin: 0, marginBottom: '4px' }}>Dashboard</h2>
          <p style={{ margin: 0, fontSize: '0.95rem' }}>Welcome back! Here's your real-time financial overview.</p>
        </div>
        <div className="dashboard-header-actions">
          <button
            onClick={() => setAiBudgetModalOpen(true)}
            style={{
              padding: '9px 16px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, rgba(223, 167, 82, 0.2), rgba(212, 157, 79, 0.08))',
              border: '1px solid rgba(223, 167, 82, 0.4)',
              color: 'var(--primary-gold)',
              fontWeight: 700,
              fontSize: '0.88rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 16px rgba(223, 167, 82, 0.15)',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(223, 167, 82, 0.3)';
              e.currentTarget.style.transform = 'translateY(-1px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(223, 167, 82, 0.2), rgba(212, 157, 79, 0.08))';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            <AiAdvisorLogo size="xs" glow={false} state="idle" />
            <span>AI Budget Planner</span>
          </button>

          <button
            onClick={() => setIsModalOpen(true)}
            className="btn btn-secondary"
            style={{ color: 'var(--primary)', borderColor: 'var(--primary)', background: 'rgba(212, 157, 79, 0.1)', flexShrink: 0 }}
          >
            <Plus size={18} /> Add Transaction
          </button>
        </div>
      </div>

      {/* AI Advisor Monthly Income Analysis Banner */}
      <div
        className="glass glass-card animate-fade-in"
        style={{
          marginBottom: '28px',
          padding: '16px 22px',
          background: 'linear-gradient(135deg, rgba(223, 167, 82, 0.12) 0%, rgba(10, 14, 20, 0.85) 100%)',
          border: '1px solid rgba(223, 167, 82, 0.3)',
          borderRadius: '18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          flexWrap: 'wrap',
          boxShadow: '0 8px 30px rgba(0, 0, 0, 0.3)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
          <AiAdvisorLogo size="md" state="active" interactive={true} />
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                AI Advisor: Monthly Income Analysis & Auto-Budgeting
              </h4>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, background: 'rgba(34, 197, 94, 0.15)', color: 'var(--income)', padding: '2px 8px', borderRadius: '12px', border: '1px solid rgba(34, 197, 94, 0.3)' }}>
                Real-Time Analysis Active
              </span>
            </div>
            <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Analyzed Income: <strong style={{ color: 'var(--income)' }}>₹{(financials.monthlyIncome || 30000).toLocaleString('en-IN')}</strong> • AI can plan your optimal 50/30/20 category allocations with 1-click.
            </p>
          </div>
        </div>

        <div className="ai-banner-actions">
          <Link
            to="/chatbot"
            style={{
              padding: '8px 14px',
              borderRadius: '10px',
              background: 'var(--bg-muted)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-primary)',
              textDecoration: 'none',
              fontSize: '0.84rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Sparkles size={14} color="var(--primary-gold)" />
            <span>Ask AI Advisor</span>
          </Link>
          <button
            onClick={() => setAiBudgetModalOpen(true)}
            style={{
              padding: '8px 18px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, var(--primary-gold), #D49D4F)',
              color: 'var(--gold-btn-text)',
              border: 'none',
              fontSize: '0.84rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 4px 14px rgba(223, 167, 82, 0.3)'
            }}
          >
            <Zap size={14} fill="#0A0D14" />
            <span>Analyse & Plan Budget</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid summary-cards-grid" style={{ marginBottom: '32px', minWidth: 0, maxWidth: '100%', width: '100%' }}>
        
        {/* Total Balance Card */}
        <div 
          className="glass glass-card relative overflow-hidden" 
          style={{ 
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: '175px',
            padding: '22px 24px',
            minWidth: 0,
            maxWidth: '100%',
            width: '100%',
            boxSizing: 'border-box',
            overflow: 'hidden'
          }}
        >
          {/* Top Row */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', minWidth: 0 }}>
            <h3 style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', fontWeight: 600, margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              Total Balance
            </h3>
            <div style={{ background: 'rgba(212, 157, 79, 0.12)', border: '1px solid var(--primary-gold)', width: '32px', height: '32px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Wallet size={16} color="var(--primary-gold)" />
            </div>
          </div>

          {/* Amount Row */}
          <div style={{ margin: '8px 0 6px 0', minWidth: 0, width: '100%', overflow: 'hidden' }}>
            <DashboardDynamicAmount 
              amount={financials.totalBalance} 
              color={financials.totalBalance < 0 ? '#EF4444' : 'var(--text-primary)'} 
            />
          </div>

          {/* Bottom Row & Bar */}
          <div style={{ width: '100%', minWidth: 0 }}>
            <div style={{ width: '100%', height: '4px', backgroundColor: 'var(--bg-muted)', borderRadius: '2px', overflow: 'hidden', marginBottom: '8px' }}>
              <div style={{ width: '100%', height: '100%', background: 'linear-gradient(90deg, rgba(223, 167, 82, 0.4), var(--primary-gold))', borderRadius: '2px' }} />
            </div>
            <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '0.78rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              Net worth based on recorded transactions
            </p>
          </div>
        </div>

        {/* Monthly Income Card */}
        <div 
          className="glass glass-card relative overflow-hidden" 
          style={{ 
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: '175px',
            padding: '22px 24px',
            minWidth: 0,
            maxWidth: '100%',
            width: '100%',
            boxSizing: 'border-box',
            overflow: 'hidden'
          }}
        >
          {/* Top Row */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1, marginRight: '8px', flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', fontWeight: 600, margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                Monthly Income
              </h3>
              <button
                type="button"
                onClick={handleOpenIncomeModal}
                title="Edit Monthly Income"
                style={{
                  background: 'rgba(212, 157, 79, 0.12)',
                  border: '1px solid rgba(212, 157, 79, 0.35)',
                  borderRadius: '6px',
                  color: 'var(--primary-gold)',
                  padding: '2px 8px',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  flexShrink: 0,
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'var(--primary-gold)';
                  e.currentTarget.style.background = 'rgba(212, 157, 79, 0.25)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(212, 157, 79, 0.35)';
                  e.currentTarget.style.background = 'rgba(212, 157, 79, 0.12)';
                }}
              >
                <Pencil size={11} />
                <span>Edit</span>
              </button>

              <button
                type="button"
                onClick={() => setAiBudgetModalOpen(true)}
                title="AI Plan Budget based on this income"
                style={{
                  background: 'rgba(223, 167, 82, 0.18)',
                  border: '1px solid var(--primary-gold)',
                  borderRadius: '6px',
                  color: 'var(--primary-gold)',
                  padding: '2px 8px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  flexShrink: 0
                }}
              >
                <Sparkles size={11} />
                <span>AI Plan</span>
              </button>
            </div>
            <div style={{ background: 'rgba(34, 197, 94, 0.12)', border: '1px solid #22C55E', width: '32px', height: '32px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <ArrowDownLeft size={16} color="#22C55E" />
            </div>
          </div>

          {/* Amount Row */}
          <div style={{ margin: '8px 0 6px 0', minWidth: 0, width: '100%', overflow: 'hidden' }}>
            <DashboardDynamicAmount 
              amount={financials.monthlyIncome} 
              color="#22C55E" 
            />
          </div>

          {/* Income Progress Bar & Status */}
          <div style={{ width: '100%', minWidth: 0 }}>
            <div style={{ width: '100%', height: '4px', backgroundColor: 'var(--bg-muted)', borderRadius: '2px', overflow: 'hidden', marginBottom: '8px' }}>
              <div style={{
                width: financials.monthlyIncome > 0 ? '100%' : '0%',
                height: '100%',
                background: 'linear-gradient(90deg, #10B981, #22C55E)',
                borderRadius: '2px',
                transition: 'width 0.4s ease'
              }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)', minWidth: 0, width: '100%' }}>
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {financials.monthlyIncome > 0 ? 'Recorded income this month' : 'No income recorded this month'}
              </span>
              <Link 
                to="/budgets" 
                style={{ 
                  color: 'var(--primary-gold)', 
                  textDecoration: 'none', 
                  fontSize: '0.78rem', 
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px',
                  flexShrink: 0,
                  marginLeft: '8px'
                }}
              >
                <span>Planner</span>
                <span style={{ fontSize: '0.85rem' }}>→</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Monthly Expenses Card */}
        <div 
          className="glass glass-card relative overflow-hidden" 
          style={{ 
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: '175px',
            padding: '22px 24px',
            minWidth: 0,
            maxWidth: '100%',
            width: '100%',
            boxSizing: 'border-box',
            overflow: 'hidden'
          }}
        >
          {/* Top Row */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', minWidth: 0 }}>
            <h3 style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', fontWeight: 600, margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              Monthly Expenses
            </h3>
            <div style={{ background: 'rgba(239, 68, 68, 0.12)', border: '1px solid #EF4444', width: '32px', height: '32px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <ArrowUpRight size={16} color="#EF4444" />
            </div>
          </div>

          {/* Amount Row */}
          <div style={{ margin: '8px 0 6px 0', minWidth: 0, width: '100%', overflow: 'hidden' }}>
            <DashboardDynamicAmount 
              amount={financials.monthlyExpenses} 
              color={financials.monthlyExpenses > 0 ? '#EF4444' : 'var(--text-primary)'} 
            />
          </div>

          {/* Expense Utilization Bar & Status */}
          <div style={{ width: '100%', minWidth: 0 }}>
            {(() => {
              const baseInc = financials.monthlyIncome > 0 ? financials.monthlyIncome : (budgetData?.monthlyIncome || 0);
              const expRatio = baseInc > 0 ? Math.min(100, Math.round((financials.monthlyExpenses / baseInc) * 100)) : (financials.monthlyExpenses > 0 ? 100 : 0);
              let barBg = '#22C55E';
              if (expRatio > 90) barBg = '#EF4444';
              else if (expRatio > 70) barBg = '#F59E0B';

              return (
                <>
                  <div style={{ width: '100%', height: '4px', backgroundColor: 'var(--bg-muted)', borderRadius: '2px', overflow: 'hidden', marginBottom: '8px' }}>
                    <div style={{
                      width: `${Math.max(4, expRatio)}%`,
                      height: '100%',
                      backgroundColor: barBg,
                      borderRadius: '2px',
                      transition: 'width 0.4s ease'
                    }} />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {expRatio > 0 ? `${expRatio}% of income spent` : 'Current month recorded expenses'}
                    </span>
                    {baseInc > 0 && expRatio > 0 && (
                      <span style={{ fontWeight: 600, color: expRatio > 90 ? '#EF4444' : '#94A3B8', flexShrink: 0, marginLeft: '8px' }}>
                        ₹{Math.max(0, baseInc - financials.monthlyExpenses).toLocaleString('en-IN')} left
                      </span>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>

      </div>

      {/* Main Content Grid: Recent Transactions & Spending Overview */}
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '32px' }}>
        {/* Recent Transactions Section */}
        <div className="glass glass-card flex flex-col" style={{ minHeight: '420px' }}>
          <div className="flex justify-between items-center mb-6">
            <h3 style={{ margin: 0 }}>Recent Transactions</h3>
            {financials.transactions && financials.transactions.length > 0 && (
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                {financials.transactions.length} total
              </span>
            )}
          </div>

          {!financials.transactions || financials.transactions.length === 0 ? (
            <div style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '40px 20px',
              textAlign: 'center',
              border: '1px dashed var(--border-color)',
              borderRadius: '12px'
            }}>
              <Receipt size={48} style={{ color: 'var(--text-secondary)', opacity: 0.3, marginBottom: '16px' }} />
              <p style={{ margin: 0, fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                No transactions yet. Add your first transaction.
              </p>
              <button
                onClick={() => setIsModalOpen(true)}
                className="btn btn-primary"
                style={{ padding: '8px 20px', fontSize: '0.9rem' }}
              >
                <Plus size={16} /> Add Transaction
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', overflowY: 'auto', maxHeight: '420px', paddingRight: '4px' }}>
              {financials.transactions.map((t) => {
                const Icon = getCategoryIcon(t.category, t.type);
                const isIncome = t.type === 'income';

                return (
                  <div 
                    key={t.id} 
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '14px',
                      padding: '12px 16px',
                      background: 'var(--bg-muted)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '12px',
                      transition: 'all 0.2s ease',
                      minWidth: 0,
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.035)';
                      e.currentTarget.style.borderColor = 'rgba(212, 157, 79, 0.25)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.02)';
                      e.currentTarget.style.borderColor = 'var(--border-color)';
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
                      <div style={{
                        width: '38px',
                        height: '38px',
                        background: isIncome ? 'rgba(34, 197, 94, 0.12)' : 'rgba(212, 157, 79, 0.12)',
                        border: isIncome ? '1px solid rgba(34, 197, 94, 0.3)' : '1px solid rgba(212, 157, 79, 0.3)',
                        borderRadius: '10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <Icon size={18} color={isIncome ? 'var(--success)' : 'var(--primary)'} />
                      </div>
                      <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <h4 style={{ margin: 0, fontSize: '0.94rem', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontFamily: 'inherit' }}>
                          {t.description || t.category}
                        </h4>
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {formatDateDisplay(t.date)} • {t.category}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
                      <div style={{ 
                        fontWeight: '700', 
                        fontSize: '0.98rem', 
                        color: isIncome ? 'var(--success)' : 'var(--danger)',
                        textAlign: 'right',
                        whiteSpace: 'nowrap'
                      }}>
                        {isIncome ? '+' : '-'} {formatCurrency(t.amount)}
                      </div>
                      <button
                        onClick={() => handleDeleteTransaction(t.id)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--danger)',
                          cursor: 'pointer',
                          padding: '6px',
                          borderRadius: '6px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: 0.7,
                          transition: 'all 0.2s'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.opacity = '1';
                          e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.15)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.opacity = '0.7';
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }}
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

        {/* Spending Overview Section - Matching Target Design */}
        <div 
          className="glass glass-card flex flex-col" 
          style={{ 
            minHeight: '420px',
            backgroundColor: 'var(--bg-card-subtle)',
            border: '1px solid var(--border-color)',
            padding: '24px 22px'
          }}
        >
          {/* Header with Title and Period Filter */}
          <div className="flex justify-between items-center mb-6" style={{ width: '100%', gap: '12px', flexWrap: 'nowrap' }}>
            <h3 
              style={{ 
                margin: 0, 
                fontSize: '1.4rem', 
                fontWeight: 700, 
                fontFamily: "'Playfair Display', 'DM Serif Display', Georgia, serif",
                letterSpacing: '-0.01em',
                color: 'var(--text-primary)',
                whiteSpace: 'nowrap'
              }}
            >
              Spending Overview
            </h3>

            {/* Styled Period Dropdown */}
            <div ref={periodDropdownRef} style={{ position: 'relative', flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => setIsPeriodDropdownOpen(!isPeriodDropdownOpen)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-primary)',
                  fontSize: '0.98rem',
                  fontWeight: 600,
                  fontFamily: "'Playfair Display', 'DM Serif Display', Georgia, serif",
                  cursor: 'pointer',
                  padding: '4px 8px',
                  borderRadius: '6px',
                  whiteSpace: 'nowrap',
                  transition: 'background 0.2s ease, opacity 0.2s ease'
                }}
                onMouseEnter={(e) => e.currentTarget.style.opacity = '0.8'}
                onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
              >
                <span>{currentPeriodLabel}</span>
                <ChevronDown 
                  size={16} 
                  style={{ 
                    transition: 'transform 0.2s ease', 
                    transform: isPeriodDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)' 
                  }} 
                />
              </button>

              {isPeriodDropdownOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    right: 0,
                    backgroundColor: '#181A22',
                    border: '1px solid var(--border-color)',
                    borderRadius: '10px',
                    boxShadow: 'var(--shadow-card)',
                    zIndex: 50,
                    minWidth: '140px',
                    overflow: 'hidden',
                    padding: '4px 0'
                  }}
                >
                  {PERIOD_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        setSelectedPeriod(opt.key);
                        setIsPeriodDropdownOpen(false);
                      }}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '9px 14px',
                        background: selectedPeriod === opt.key ? 'rgba(244, 206, 100, 0.15)' : 'transparent',
                        color: selectedPeriod === opt.key ? '#F4CE64' : 'var(--text-primary)',
                        fontWeight: selectedPeriod === opt.key ? 600 : 400,
                        border: 'none',
                        fontSize: '0.88rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        transition: 'background 0.15s ease'
                      }}
                      onMouseEnter={(e) => {
                        if (selectedPeriod !== opt.key) {
                          e.currentTarget.style.backgroundColor = 'var(--border-color)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (selectedPeriod !== opt.key) {
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Content: Donut Chart on Left + Legend Breakdown on Right */}
          {categoriesList.length === 0 || totalSpendingAmount <= 0 ? (
            <div style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '40px 20px',
              textAlign: 'center',
              border: '1px dashed var(--border-color)',
              borderRadius: '12px'
            }}>
              <PieChartIcon size={46} style={{ color: 'var(--gold-text)', opacity: 0.4, marginBottom: '14px' }} />
              <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-secondary)', maxWidth: '280px', marginBottom: '14px' }}>
                No expense data recorded for {currentPeriodLabel.toLowerCase()}.
              </p>
              <button
                onClick={() => setIsModalOpen(true)}
                className="btn btn-secondary"
                style={{ padding: '6px 16px', fontSize: '0.85rem', borderColor: 'var(--primary)', color: 'var(--primary)' }}
              >
                <Plus size={15} /> Add Expense
              </button>
            </div>
          ) : (
            <div 
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'space-between', 
                gap: '24px', 
                flex: 1,
                minWidth: 0,
                width: '100%'
              }}
            >
              {/* Left Column: Donut Chart with Center Total */}
              <div 
                style={{ 
                  position: 'relative', 
                  width: '170px', 
                  height: '170px', 
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                {renderDonutChart()}
                <DonutCenterAmount amount={totalSpendingAmount} color="#F4CE64" />
              </div>

              {/* Right Column: Category Breakdown List with CSS Grid Columns */}
              <div 
                style={{ 
                  flex: 1, 
                  minWidth: 0, 
                  display: 'flex', 
                  flexDirection: 'column', 
                  gap: '12px', 
                  maxHeight: '320px', 
                  overflowY: 'auto', 
                  paddingRight: '4px' 
                }}
              >
                {categoriesList.map((item) => {
                  const friendlyName = getCleanCategoryName(item.category);
                  const isHovered = hoveredCategory === item.category;

                  return (
                    <div
                      key={item.category}
                      onMouseEnter={() => setHoveredCategory(item.category)}
                      onMouseLeave={() => setHoveredCategory(null)}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0, 1fr) auto auto',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '4px 6px',
                        borderRadius: '6px',
                        transition: 'background 0.2s ease, opacity 0.2s ease',
                        backgroundColor: isHovered ? 'var(--border-color)' : 'transparent',
                        cursor: 'pointer'
                      }}
                    >
                      {/* Column 1: Bullet & Category Name */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, overflow: 'hidden' }}>
                        <span 
                          style={{ 
                            width: '8px', 
                            height: '8px', 
                            borderRadius: '50%', 
                            backgroundColor: item.color, 
                            flexShrink: 0,
                            boxShadow: `0 0 6px ${item.color}88`
                          }} 
                        />
                        <span 
                          style={{ 
                            color: 'var(--text-primary)', 
                            fontSize: '0.95rem', 
                            fontWeight: 500,
                            whiteSpace: 'nowrap', 
                            overflow: 'hidden', 
                            textOverflow: 'ellipsis' 
                          }}
                          title={friendlyName}
                        >
                          {friendlyName}
                        </span>
                      </div>

                      {/* Column 2: Percentage */}
                      <span 
                        style={{ 
                          color: 'var(--text-primary)', 
                          fontSize: '0.95rem', 
                          fontWeight: 700, 
                          minWidth: '38px', 
                          textAlign: 'right',
                          paddingLeft: '4px'
                        }}
                      >
                        {item.percent}%
                      </span>

                      {/* Column 3: Amount */}
                      <span 
                        style={{ 
                          color: 'var(--text-primary)', 
                          fontSize: '0.95rem', 
                          fontWeight: 600, 
                          textAlign: 'right',
                          whiteSpace: 'nowrap',
                          paddingLeft: '6px'
                        }}
                        title={formatCurrency(item.amount)}
                      >
                        {formatCurrency(item.amount)}
                      </span>
                    </div>
                  );
                })}
              </div>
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
        <div 
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.78)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '20px'
          }}
          onClick={() => setIncomeModalOpen(false)}
        >
          <div 
            className="glass-card animate-scale-up"
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid rgba(212, 157, 79, 0.28)',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '440px',
              padding: '28px',
              boxShadow: 'var(--shadow-card)',
              position: 'relative'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  background: 'rgba(34, 197, 94, 0.12)',
                  border: '1px solid #22C55E',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <ArrowDownLeft size={18} color="#22C55E" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)' }}>Edit Monthly Income</h3>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Update your baseline monthly budget income</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIncomeModalOpen(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  padding: '4px',
                  borderRadius: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveIncome}>
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Monthly Income Amount (₹)
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <span style={{
                    position: 'absolute',
                    left: '14px',
                    color: 'var(--primary-gold)',
                    fontWeight: 700,
                    fontSize: '1.1rem'
                  }}>₹</span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={incomeInput}
                    onChange={(e) => setIncomeInput(e.target.value)}
                    placeholder="e.g. 30000"
                    autoFocus
                    required
                    style={{
                      width: '100%',
                      backgroundColor: 'var(--bg-muted)',
                      border: '1px solid rgba(212, 157, 79, 0.35)',
                      borderRadius: '10px',
                      padding: '12px 14px 12px 34px',
                      color: 'var(--text-primary)',
                      fontSize: '1.15rem',
                      fontWeight: 600,
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>

              {/* Quick Presets */}
              <div style={{ marginBottom: '24px' }}>
                <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '8px', fontWeight: 500 }}>
                  Quick select presets:
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {[20000, 30000, 50000, 75000, 100000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setIncomeInput(preset.toString())}
                      style={{
                        background: incomeInput === preset.toString() ? 'rgba(212, 157, 79, 0.25)' : 'var(--border-color)',
                        border: incomeInput === preset.toString() ? '1px solid var(--primary-gold)' : '1px solid var(--border-color)',
                        borderRadius: '6px',
                        color: incomeInput === preset.toString() ? 'var(--primary-gold)' : '#CBD5E1',
                        padding: '4px 10px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      ₹{preset.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setIncomeModalOpen(false)}
                  className="btn btn-secondary"
                  style={{ padding: '10px 18px', fontSize: '0.9rem' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{
                    padding: '10px 22px',
                    fontSize: '0.9rem',
                    fontWeight: 700,
                    background: 'linear-gradient(135deg, #F4CE64 0%, #D49D4F 100%)',
                    color: 'var(--gold-btn-text)',
                    border: 'none',
                    borderRadius: '8px',
                    cursor: 'pointer'
                  }}
                >
                  Save Income
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* AI INCOME & BUDGET PLANNER MODAL */}
      <AiIncomeBudgetModal
        isOpen={aiBudgetModalOpen}
        onClose={() => setAiBudgetModalOpen(false)}
        initialIncome={financials.monthlyIncome > 0 ? financials.monthlyIncome : (budgetData?.monthlyIncome || 30000)}
        onApplySuccess={handleAiPlanSuccess}
      />

      {/* AI SUCCESS TOAST */}
      {aiToastMessage && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            backgroundColor: '#0F131A',
            border: '1px solid var(--primary-gold)',
            borderRadius: '16px',
            padding: '16px 20px',
            boxShadow: 'var(--shadow-card)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            zIndex: 9999,
            animation: 'fadeIn 0.3s ease'
          }}
        >
          <AiAdvisorLogo size="xs" state="active" glow={false} />
          <div>
            <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block' }}>
              AI Budget Plan Applied!
            </span>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: 0 }}>
              {aiToastMessage}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
