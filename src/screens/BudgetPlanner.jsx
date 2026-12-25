import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Pencil,
  Trash2,
  TrendingDown,
  Sparkles,
  Calendar,
  X,
  AlertCircle,
  Percent,
  PiggyBank,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRight,
  Target,
  Utensils,
  Home,
  Car,
  Zap,
  ShoppingBag,
  HeartPulse,
  Film,
  BookOpen,
  Plane,
  Layers,
  MoreHorizontal,
  CheckCircle2,
  Repeat,
  ShieldCheck,
  Lightbulb,
  Info,
  Bot
} from 'lucide-react';
import { 
  budgetService, 
  CATEGORY_COLOR_PALETTE,
  PRESET_CATEGORY_OPTIONS 
} from '../services/budgetService';
import { transactionService } from '../services/transactionService';

// Category Icon Helper Component
function CategoryIcon({ iconName, color = 'var(--primary-gold)', size = 16 }) {
  const iconMap = {
    Utensils,
    Home,
    Car,
    Zap,
    ShoppingBag,
    HeartPulse,
    Film,
    BookOpen,
    Plane,
    Layers,
    MoreHorizontal
  };

  const IconComponent = iconMap[iconName] || Layers;
  return <IconComponent size={size} color={color} />;
}

// Dynamic responsive amount that shrinks for very large values (e.g. ₹10,00,00,00,00,000)
function DynamicAmount({ amount, color = 'var(--text-primary)', maxFontSize = 1.9, minFontSize = 0.82 }) {
  const containerRef = useRef(null);
  const textRef = useRef(null);
  const [fontSize, setFontSize] = useState(`${maxFontSize}rem`);

  const formatVal = (val) => {
    const num = parseFloat(val) || 0;
    const absVal = Math.abs(num);
    const formatted = absVal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return num < 0 ? `-₹${formatted}` : `₹${formatted}`;
  };

  const formattedAmount = formatVal(amount);

  useEffect(() => {
    const adjustFontSize = () => {
      if (!containerRef.current || !textRef.current) return;
      const containerWidth = containerRef.current.clientWidth;
      if (containerWidth <= 0) return;

      let currentSizePx = maxFontSize * 16;
      if (formattedAmount.length > 24) {
        currentSizePx = Math.min(currentSizePx, 12.5);
      } else if (formattedAmount.length > 18) {
        currentSizePx = Math.min(currentSizePx, 15);
      } else if (formattedAmount.length > 14) {
        currentSizePx = Math.min(currentSizePx, 20);
      }

      textRef.current.style.fontSize = `${currentSizePx}px`;

      const textWidth = textRef.current.scrollWidth;
      if (textWidth > containerWidth && textWidth > 0) {
        const ratio = (containerWidth - 4) / textWidth;
        const newSizePx = Math.max(minFontSize * 16, Math.floor(currentSizePx * ratio));
        setFontSize(`${newSizePx}px`);
      } else {
        setFontSize(`${currentSizePx}px`);
      }
    };

    adjustFontSize();
    window.addEventListener('resize', adjustFontSize);
    return () => window.removeEventListener('resize', adjustFontSize);
  }, [formattedAmount, maxFontSize, minFontSize]);

  return (
    <div ref={containerRef} style={{ width: '100%', minWidth: 0, overflow: 'hidden', display: 'flex', alignItems: 'center' }}>
      <h3
        ref={textRef}
        className="font-numeric"
        style={{
          color: color,
          fontSize: fontSize,
          margin: 0,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          lineHeight: '1.15',
          letterSpacing: '-0.02em',
          fontWeight: 700,
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          fontVariantNumeric: 'tabular-nums',
          fontFeatureSettings: "'tnum' 1, 'cv01' 1, 'cv02' 1"
        }}
      >
        {formattedAmount}
      </h3>
    </div>
  );
}

// Circular Progress Component for Savings Rate and Probability
function CircularProgress({ percentage, size = 68, strokeWidth = 6.5, color = '#DFA752', trackColor = '#23232C', showText = true }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const validPercentage = Math.max(0, Math.min(100, isNaN(percentage) ? 0 : percentage));
  const offset = circumference - (validPercentage / 100) * circumference;

  return (
    <div style={{ position: 'relative', width: size, height: size, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)', overflow: 'visible' }}>
        {/* Track Ring */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        {/* Progress Ring */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          fill="transparent"
          style={{ transition: 'stroke-dashoffset 0.6s cubic-bezier(0.4, 0, 0.2, 1)' }}
        />
      </svg>
      {showText && (
        <div style={{
          position: 'absolute',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          <span 
            className="font-numeric"
            style={{ 
              fontSize: '13px', 
              fontWeight: 800, 
              color: 'var(--text-primary)',
              fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
              fontVariantNumeric: 'tabular-nums' 
            }}
          >
            {Math.round(validPercentage)}%
          </span>
        </div>
      )}
    </div>
  );
}

// SVG Donut Chart Component
function DonutChart({ data, totalAmount, activeHoverId, setActiveHoverId }) {
  const size = 260;
  const strokeWidth = 36;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  // Calculate slice segments
  const slices = useMemo(() => {
    if (!data || data.length === 0 || totalAmount <= 0) {
      return [{
        id: 'empty',
        color: '#23232C',
        strokeDasharray: `${circumference} ${circumference}`,
        strokeDashoffset: 0,
        percent: 100
      }];
    }

    let currentOffset = 0;
    return data.map((item) => {
      const slicePercent = (item.planned / totalAmount) * 100;
      const sliceLength = (slicePercent / 100) * circumference;
      const dashArray = `${sliceLength} ${circumference - sliceLength}`;
      const dashOffset = -currentOffset;
      currentOffset += sliceLength;

      return {
        id: item.id,
        name: item.name,
        color: item.color,
        amount: item.planned,
        percent: slicePercent,
        strokeDasharray: dashArray,
        strokeDashoffset: dashOffset
      };
    });
  }, [data, totalAmount, circumference]);

  return (
    <div style={{ position: 'relative', width: size, height: size, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)', overflow: 'visible' }}>
        {slices.map((slice) => {
          const isHovered = activeHoverId === slice.id;
          return (
            <circle
              key={slice.id}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={slice.color}
              strokeWidth={isHovered ? strokeWidth + 6 : strokeWidth}
              strokeDasharray={slice.strokeDasharray}
              strokeDashoffset={slice.strokeDashoffset}
              fill="transparent"
              style={{
                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                cursor: 'pointer',
                opacity: activeHoverId && !isHovered ? 0.4 : 1
              }}
              onMouseEnter={() => setActiveHoverId(slice.id)}
              onMouseLeave={() => setActiveHoverId(null)}
            />
          );
        })}
      </svg>

      {/* Center Label & Total Amount */}
      <div style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        padding: '0 24px',
        pointerEvents: 'none'
      }}>
        <div style={{ width: '100%', maxWidth: '170px' }}>
          <DynamicAmount amount={totalAmount} color="var(--text-primary)" maxFontSize={1.45} minFontSize={0.75} />
        </div>
        <span style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-secondary)', fontWeight: 600, marginTop: '2px' }}>
          Total Expenses
        </span>
      </div>
    </div>
  );
}

export default function BudgetPlanner() {
  const navigate = useNavigate();
  // Current selected month state (e.g. September 2026 default)
  const [currentDate, setCurrentDate] = useState(() => new Date(2026, 8, 1)); // September 2026
  
  const yearMonth = useMemo(() => {
    const y = currentDate.getFullYear();
    const m = String(currentDate.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }, [currentDate]);

  const monthLabel = useMemo(() => {
    return currentDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  }, [currentDate]);

  // Budget data state
  const [budgetData, setBudgetData] = useState(() => budgetService.getMonthlyBudget(yearMonth));
  const [activeHoverId, setActiveHoverId] = useState(null);

  // Modals state
  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [incomeInput, setIncomeInput] = useState('');

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null); // null = add, object = edit
  const [catName, setCatName] = useState('');
  const [catBudget, setCatBudget] = useState('');
  const [catPlanned, setCatPlanned] = useState('');
  const [catColor, setCatColor] = useState(CATEGORY_COLOR_PALETTE[0]);
  const [catIcon, setCatIcon] = useState('Layers');
  const [modalError, setModalError] = useState('');

  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  // AI Budget Advisor Recommendation Modal State
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiIncomeInput, setAiIncomeInput] = useState('30000');
  const [aiToast, setAiToast] = useState('');  // Load and subscribe to budget changes
  useEffect(() => {
    const data = budgetService.getMonthlyBudget(yearMonth);
    setBudgetData(data);

    const unsubscribe = budgetService.subscribe(() => {
      setBudgetData(budgetService.getMonthlyBudget(yearMonth));
    });
    return unsubscribe;
  }, [yearMonth]);

  // Navigate months
  const handlePrevMonth = () => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  // Calculations
  const monthlyIncome = budgetData?.monthlyIncome || 0;
  const categories = budgetData?.categories || [];

  const totalPlannedExpenses = useMemo(() => {
    return categories.reduce((sum, c) => sum + (parseFloat(c.planned) || 0), 0);
  }, [categories]);

  const totalBudgetedExpenses = useMemo(() => {
    return categories.reduce((sum, c) => sum + (parseFloat(c.budget) || 0), 0);
  }, [categories]);

  const expectedSavings = monthlyIncome - totalPlannedExpenses;

  const savingsRate = useMemo(() => {
    if (monthlyIncome <= 0) return 0;
    const rate = (expectedSavings / monthlyIncome) * 100;
    return Math.max(0, rate);
  }, [expectedSavings, monthlyIncome]);

  const savingsStatus = useMemo(() => {
    if (savingsRate >= 40) return { label: 'Great!', color: 'var(--income)' };
    if (savingsRate >= 20) return { label: 'On Track!', color: 'var(--primary-gold)' };
    if (savingsRate > 0) return { label: 'Moderate', color: '#F59E0B' };
    return { label: 'Needs Attention', color: 'var(--expense)' };
  }, [savingsRate]);



  // Income update
  const openIncomeModal = () => {
    setIncomeInput(monthlyIncome.toString());
    setIncomeModalOpen(true);
  };

  const handleSaveIncome = (e) => {
    e.preventDefault();
    const val = parseFloat(incomeInput);
    if (!isNaN(val) && val >= 0) {
      budgetService.updateMonthlyIncome(yearMonth, val);
      transactionService.syncMonthlyIncomeTransaction(yearMonth, val);
      setIncomeModalOpen(false);
    }
  };

  // Category Add/Edit
  const openAddCategoryModal = () => {
    setEditingCategory(null);
    setCatName('');
    setCatBudget('');
    setCatPlanned('');
    const colorIndex = categories.length % CATEGORY_COLOR_PALETTE.length;
    setCatColor(CATEGORY_COLOR_PALETTE[colorIndex]);
    setCatIcon('Layers');
    setModalError('');
    setCategoryModalOpen(true);
  };

  const openEditCategoryModal = (cat) => {
    setEditingCategory(cat);
    setCatName(cat.name);
    setCatBudget(cat.budget.toString());
    setCatPlanned(cat.planned.toString());
    setCatColor(cat.color || CATEGORY_COLOR_PALETTE[0]);
    setCatIcon(cat.icon || 'Layers');
    setModalError('');
    setCategoryModalOpen(true);
  };

  const handleSelectPreset = (preset) => {
    setCatName(preset.name);
    setCatIcon(preset.icon);
    setCatColor(preset.defaultColor);
  };

  const handleSaveCategory = (e) => {
    e.preventDefault();
    setModalError('');

    if (!catName.trim()) {
      setModalError('Please enter a category name');
      return;
    }

    const budgetVal = parseFloat(catBudget);
    const plannedVal = parseFloat(catPlanned);

    if (isNaN(budgetVal) || budgetVal < 0) {
      setModalError('Please enter a valid budget amount');
      return;
    }

    if (isNaN(plannedVal) || plannedVal < 0) {
      setModalError('Please enter a valid planned amount');
      return;
    }

    if (editingCategory) {
      budgetService.updateCategory(yearMonth, editingCategory.id, {
        name: catName,
        budget: budgetVal,
        planned: plannedVal,
        color: catColor,
        icon: catIcon
      });
    } else {
      budgetService.addCategory(yearMonth, {
        name: catName,
        budget: budgetVal,
        planned: plannedVal,
        color: catColor,
        icon: catIcon
      });
    }

    setCategoryModalOpen(false);
  };

  const handleDeleteCategory = (catId) => {
    budgetService.deleteCategory(yearMonth, catId);
    setDeleteConfirmId(null);
  };

  // AI Monthly Budget Recommendation Handlers
  const handleOpenAiAdvisor = () => {
    setAiIncomeInput(monthlyIncome > 0 ? monthlyIncome.toString() : '30000');
    setAiModalOpen(true);
  };

  const handleApplyAiBudget = (customInc) => {
    const inc = parseFloat(customInc !== undefined ? customInc : aiIncomeInput) || monthlyIncome || 30000;
    budgetService.applyRecommendedBudget(yearMonth, inc);
    transactionService.syncMonthlyIncomeTransaction(yearMonth, inc);
    setAiModalOpen(false);
    setAiToast(`AI Recommended 50/30/20 Budget applied to ${monthLabel}!`);
    setTimeout(() => setAiToast(''), 4000);
  };



  return (
    <div style={{
      width: '100%',
      maxWidth: '1440px',
      margin: '0 auto',
      padding: '24px 28px 56px',
      boxSizing: 'border-box',
      minWidth: 0,
      overflowX: 'hidden',
      color: 'var(--text-primary)',
      fontFamily: "'Inter', -apple-system, sans-serif"
    }}>

      {/* AI RECOMMENDATION SUCCESS TOAST */}
      {aiToast && (
        <div style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--primary-gold)',
          borderRadius: '16px',
          padding: '16px 22px',
          boxShadow: 'var(--shadow-card)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          zIndex: 2000,
          animation: 'fadeIn 0.3s ease'
        }}>
          <div style={{
            width: '32px',
            height: '32px',
            borderRadius: '10px',
            background: 'rgba(223, 167, 82, 0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <Sparkles size={18} color="var(--primary-gold)" />
          </div>
          <div>
            <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block' }}>
              AI Recommendation Applied
            </span>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0 }}>
              {aiToast}
            </p>
          </div>
        </div>
      )}
      


      {/* PAGE HEADER & TOP CONTROLS */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '18px',
        marginBottom: '26px'
      }}>
        {/* Title & Subtitle */}
        <div style={{ minWidth: 0 }}>
          <h1 style={{
            fontSize: 'clamp(1.6rem, 2.5vw, 2.2rem)',
            fontWeight: 800,
            margin: '0 0 6px 0',
            letterSpacing: '-0.02em',
            lineHeight: 1.2
          }}>
            <span style={{ color: 'var(--text-primary)' }}>Budget </span>
            <span style={{ color: 'var(--primary-gold)' }}>Planner</span>
          </h1>
          <p style={{
            fontSize: '0.92rem',
            color: 'var(--text-secondary)',
            margin: 0,
            lineHeight: 1.4
          }}>
            Plan your income, track your expenses, and get AI-powered advice to save more.
          </p>
        </div>

        {/* Month Selector Controls */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          background: 'var(--bg-card)',
          padding: '6px 10px',
          borderRadius: '16px',
          border: '1px solid var(--border-color)',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.4)'
        }}>
          <button
            onClick={handlePrevMonth}
            aria-label="Previous Month"
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              backgroundColor: '#181820',
              border: '1px solid var(--border-color)',
              color: 'var(--primary-gold)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.backgroundColor = '#22222D';
              e.currentTarget.style.borderColor = 'var(--primary-gold)';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.backgroundColor = '#181820';
              e.currentTarget.style.borderColor = 'var(--border-color)';
            }}
          >
            <ChevronLeft size={18} strokeWidth={2.5} />
          </button>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '0 12px',
            minWidth: '150px',
            justifyContent: 'center'
          }}>
            <Calendar size={16} color="var(--primary-gold)" />
            <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
              {monthLabel}
            </span>
          </div>

          <button
            onClick={handleNextMonth}
            aria-label="Next Month"
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              backgroundColor: '#181820',
              border: '1px solid var(--border-color)',
              color: 'var(--primary-gold)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.backgroundColor = '#22222D';
              e.currentTarget.style.borderColor = 'var(--primary-gold)';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.backgroundColor = '#181820';
              e.currentTarget.style.borderColor = 'var(--border-color)';
            }}
          >
            <ChevronRight size={18} strokeWidth={2.5} />
          </button>
        </div>
      </div>

      {/* SUMMARY CARDS (4 RESPONSIVE CARDS) */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))',
        gap: '18px',
        marginBottom: '26px'
      }}>
        
        {/* 1. Monthly Income */}
        <div style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '20px',
          padding: '22px 20px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          minWidth: 0,
          boxShadow: '0 8px 30px rgba(0, 0, 0, 0.35)'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                Monthly Income
              </span>
              <div style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                backgroundColor: 'rgba(34, 197, 94, 0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <ArrowDownLeft size={17} color="#22C55E" />
              </div>
            </div>

            <div style={{ margin: '2px 0 8px 0', minWidth: 0 }}>
              <DynamicAmount amount={monthlyIncome} color="#22C55E" maxFontSize={1.9} />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px solid var(--border-color)' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Your expected income for this month
            </span>
            <button
              onClick={openIncomeModal}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--primary-gold)',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                padding: 0
              }}
            >
              <Pencil size={11} />
              <span>Edit</span>
            </button>
          </div>
        </div>

        {/* 2. Planned Expenses */}
        <div style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '20px',
          padding: '22px 20px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          minWidth: 0,
          boxShadow: '0 8px 30px rgba(0, 0, 0, 0.35)'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                Planned Expenses
              </span>
              <div style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <ArrowUpRight size={17} color="#EF4444" />
              </div>
            </div>

            <div style={{ margin: '2px 0 8px 0', minWidth: 0 }}>
              <DynamicAmount amount={totalPlannedExpenses} color="#EF4444" maxFontSize={1.9} />
            </div>
          </div>

          <div style={{ paddingTop: '8px', borderTop: '1px solid var(--border-color)' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Total planned expenses
            </span>
          </div>
        </div>

        {/* 3. Expected Savings */}
        <div style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '20px',
          padding: '22px 20px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          minWidth: 0,
          boxShadow: '0 8px 30px rgba(0, 0, 0, 0.35)'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                Expected Savings
              </span>
              <div style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                backgroundColor: 'rgba(223, 167, 82, 0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <PiggyBank size={17} color="var(--primary-gold)" />
              </div>
            </div>

            <div style={{ margin: '2px 0 8px 0', minWidth: 0 }}>
              <DynamicAmount
                amount={expectedSavings}
                color={expectedSavings >= 0 ? 'var(--primary-gold)' : '#EF4444'}
                maxFontSize={1.9}
              />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px solid var(--border-color)' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Remaining amount
            </span>
            <span style={{
              fontSize: '0.76rem',
              fontWeight: 700,
              color: expectedSavings >= 0 ? '#22C55E' : '#EF4444'
            }}>
              {expectedSavings >= 0 ? 'Surplus' : 'Deficit'}
            </span>
          </div>
        </div>

        {/* 4. Savings Rate */}
        <div style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '20px',
          padding: '20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          minWidth: 0,
          boxShadow: '0 8px 30px rgba(0, 0, 0, 0.35)'
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', minWidth: 0, flex: 1, paddingRight: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                Savings Rate
              </span>
              <span style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                color: savingsStatus.color,
                backgroundColor: `${savingsStatus.color}15`,
                padding: '2px 6px',
                borderRadius: '6px'
              }}>
                {savingsStatus.label}
              </span>
            </div>

            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--primary-gold)', letterSpacing: '-0.02em', lineHeight: 1.15 }}>
              {Math.round(savingsRate)}%
            </div>
            
            <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', margin: '4px 0 0 0', lineHeight: 1.3 }}>
              You are on track to save {Math.round(savingsRate)}% of your income.
            </p>
          </div>

          <div style={{ flexShrink: 0 }}>
            <CircularProgress percentage={savingsRate} size={64} strokeWidth={6} color="var(--primary-gold)" />
          </div>
        </div>

      </div>

      {/* TWO-COLUMN SECTION: EXPENSE BREAKDOWN & SET / EDIT MONTHLY BUDGET */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 460px), 1fr))',
        gap: '24px',
        alignItems: 'start',
        marginBottom: '26px'
      }}>
        
        {/* EXPENSE BREAKDOWN CARD */}
        <div style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '24px',
          padding: '26px',
          boxShadow: 'var(--shadow-card)',
          minWidth: 0
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <div>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 700, margin: '0 0 4px 0', color: 'var(--text-primary)' }}>
                Expense Breakdown
              </h2>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0 }}>
                Planned allocation by category
              </p>
            </div>
            <div style={{
              padding: '6px 12px',
              borderRadius: '10px',
              backgroundColor: 'var(--bg-muted)',
              border: '1px solid var(--border-color)',
              fontSize: '0.8rem',
              color: 'var(--primary-gold)',
              fontWeight: 600
            }}>
              {categories.length} Categories
            </div>
          </div>

          {/* Responsive Donut Chart */}
          <div style={{ padding: '10px 0 20px 0', display: 'flex', justifyContent: 'center' }}>
            <DonutChart
              data={categories}
              totalAmount={totalPlannedExpenses}
              activeHoverId={activeHoverId}
              setActiveHoverId={setActiveHoverId}
            />
          </div>

          {/* Category List with Icon, Name, Amount, Percentage */}
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '9px',
            maxHeight: '340px',
            overflowY: 'auto',
            paddingRight: '4px'
          }}>
            {categories.map((cat) => {
              const catPercent = totalPlannedExpenses > 0
                ? Math.round((cat.planned / totalPlannedExpenses) * 100)
                : 0;
              const isHovered = activeHoverId === cat.id;

              return (
                <div
                  key={cat.id}
                  onMouseEnter={() => setActiveHoverId(cat.id)}
                  onMouseLeave={() => setActiveHoverId(null)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderRadius: '12px',
                    backgroundColor: isHovered ? 'var(--border-color)' : 'rgba(255, 255, 255, 0.02)',
                    border: isHovered ? `1px solid ${cat.color}60` : '1px solid var(--border-color)',
                    transition: 'all 0.2s ease',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                    <div style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '10px',
                      backgroundColor: `${cat.color}18`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <CategoryIcon iconName={cat.icon} color={cat.color} size={16} />
                    </div>
                    <span style={{
                      fontSize: '0.88rem',
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}>
                      {cat.name}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexShrink: 0 }}>
                    <span className="font-numeric" style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>
                      ₹{cat.planned.toLocaleString('en-IN', { minimumFractionDigits: 0 })}
                    </span>
                    <span className="font-numeric" style={{
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      color: cat.color,
                      minWidth: '38px',
                      textAlign: 'right',
                      fontVariantNumeric: 'tabular-nums'
                    }}>
                      {catPercent}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* SET / EDIT MONTHLY BUDGET CARD */}
        <div style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '24px',
          padding: '26px',
          boxShadow: 'var(--shadow-card)',
          minWidth: 0
        }}>
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginBottom: '20px'
          }}>
            <div>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 700, margin: '0 0 4px 0', color: 'var(--text-primary)' }}>
                Set / Edit Monthly Budget
              </h2>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0 }}>
                Manage category limits and planned targets
              </p>
            </div>

            {/* Action Buttons: AI Budget Advisor & Add Category */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              {/* AI Budget Advisor Recommendation Button */}
              <button
                onClick={handleOpenAiAdvisor}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '9px 16px',
                  background: 'linear-gradient(135deg, rgba(223, 167, 82, 0.22) 0%, rgba(223, 167, 82, 0.08) 100%)',
                  border: '1px solid rgba(223, 167, 82, 0.45)',
                  color: 'var(--primary-gold)',
                  borderRadius: '12px',
                  fontSize: '0.86rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 4px 15px rgba(223, 167, 82, 0.18)',
                  transition: 'all 0.2s ease'
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.background = 'linear-gradient(135deg, rgba(223, 167, 82, 0.32) 0%, rgba(223, 167, 82, 0.15) 100%)';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                  e.currentTarget.style.borderColor = 'var(--primary-gold)';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.background = 'linear-gradient(135deg, rgba(223, 167, 82, 0.22) 0%, rgba(223, 167, 82, 0.08) 100%)';
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.borderColor = 'rgba(223, 167, 82, 0.45)';
                }}
              >
                <Sparkles size={16} />
                <span>AI Budget Advisor</span>
              </button>

              {/* Add Category Button */}
              <button
                onClick={openAddCategoryModal}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '9px 18px',
                  backgroundColor: 'var(--primary-gold)',
                  color: 'var(--gold-btn-text)',
                  border: 'none',
                  borderRadius: '12px',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 4px 15px rgba(223, 167, 82, 0.3)',
                  transition: 'all 0.2s ease'
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.backgroundColor = '#EBB663';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--primary-gold)';
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                <Plus size={16} strokeWidth={2.5} />
                <span>Add Category</span>
              </button>
            </div>
          </div>

          {/* Budget Table with Category Icon, Budget, Planned, Remaining, Progress, Action */}
          <div style={{ overflowX: 'auto', minWidth: 0 }}>
            <table style={{
              width: '100%',
              borderCollapse: 'separate',
              borderSpacing: '0 8px',
              fontSize: '0.88rem',
              textAlign: 'left'
            }}>
              <thead>
                <tr style={{ color: 'var(--text-muted)', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  <th style={{ padding: '8px 12px', fontWeight: 600 }}>Category</th>
                  <th style={{ padding: '8px 12px', fontWeight: 600 }}>Budget</th>
                  <th style={{ padding: '8px 12px', fontWeight: 600 }}>Planned</th>
                  <th style={{ padding: '8px 12px', fontWeight: 600 }}>Remaining</th>
                  <th style={{ padding: '8px 12px', fontWeight: 600 }}>Progress</th>
                  <th style={{ padding: '8px 12px', fontWeight: 600, textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) => {
                  const remaining = cat.budget - cat.planned;
                  const progressRatio = cat.budget > 0 ? (cat.planned / cat.budget) * 100 : 0;

                  // Progress bar color based on usage
                  let progressColor = '#22C55E'; // green <= 80%
                  if (progressRatio > 100) {
                    progressColor = '#EF4444'; // red > 100%
                  } else if (progressRatio > 80) {
                    progressColor = '#F59E0B'; // yellow/amber 81-100%
                  }

                  return (
                    <tr
                      key={cat.id}
                      style={{
                        backgroundColor: 'var(--bg-muted)',
                        transition: 'background-color 0.2s ease'
                      }}
                      onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'var(--border-color)'}
                      onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.02)'}
                    >
                      {/* Category Icon & Name */}
                      <td style={{
                        padding: '12px',
                        borderTopLeftRadius: '12px',
                        borderBottomLeftRadius: '12px',
                        fontWeight: 600,
                        color: 'var(--text-primary)'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '8px',
                            backgroundColor: `${cat.color}20`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}>
                            <CategoryIcon iconName={cat.icon} color={cat.color} size={15} />
                          </div>
                          <span style={{ whiteSpace: 'nowrap' }}>{cat.name}</span>
                        </div>
                      </td>

                      {/* Budget Amount */}
                      <td className="font-numeric" style={{ padding: '12px', color: 'var(--text-secondary)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                        ₹{cat.budget.toLocaleString('en-IN')}
                      </td>

                      {/* Planned Amount */}
                      <td className="font-numeric" style={{ padding: '12px', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                        ₹{cat.planned.toLocaleString('en-IN')}
                      </td>

                      {/* Remaining */}
                      <td className="font-numeric" style={{
                        padding: '12px',
                        fontWeight: 700,
                        color: remaining >= 0 ? '#22C55E' : '#EF4444',
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums'
                      }}>
                        {remaining >= 0 ? `₹${remaining.toLocaleString('en-IN')}` : `-₹${Math.abs(remaining).toLocaleString('en-IN')}`}
                      </td>

                      {/* Progress */}
                      <td style={{ padding: '12px', minWidth: '100px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <div style={{
                            width: '100%',
                            height: '6px',
                            backgroundColor: '#23232C',
                            borderRadius: '3px',
                            overflow: 'hidden'
                          }}>
                            <div style={{
                              width: `${Math.min(100, progressRatio)}%`,
                              height: '100%',
                              backgroundColor: progressColor,
                              borderRadius: '3px',
                              transition: 'width 0.3s ease'
                            }} />
                          </div>
                          <span className="font-numeric" style={{ fontSize: '0.72rem', color: progressColor, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                            {Math.round(progressRatio)}%
                          </span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td style={{
                        padding: '12px',
                        borderTopRightRadius: '12px',
                        borderBottomRightRadius: '12px',
                        textAlign: 'right',
                        whiteSpace: 'nowrap'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px' }}>
                          <button
                            onClick={() => openEditCategoryModal(cat)}
                            aria-label="Edit category"
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: 'var(--text-secondary)',
                              cursor: 'pointer',
                              padding: '6px',
                              borderRadius: '8px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              transition: 'all 0.15s ease'
                            }}
                            onMouseOver={(e) => {
                              e.currentTarget.style.color = 'var(--primary-gold)';
                              e.currentTarget.style.backgroundColor = 'rgba(223, 167, 82, 0.1)';
                            }}
                            onMouseOut={(e) => {
                              e.currentTarget.style.color = '#94A3B8';
                              e.currentTarget.style.backgroundColor = 'transparent';
                            }}
                          >
                            <Pencil size={15} />
                          </button>

                          <button
                            onClick={() => setDeleteConfirmId(cat.id)}
                            aria-label="Delete category"
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: 'var(--text-secondary)',
                              cursor: 'pointer',
                              padding: '6px',
                              borderRadius: '8px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              transition: 'all 0.15s ease'
                            }}
                            onMouseOver={(e) => {
                              e.currentTarget.style.color = '#EF4444';
                              e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.12)';
                            }}
                            onMouseOut={(e) => {
                              e.currentTarget.style.color = '#94A3B8';
                              e.currentTarget.style.backgroundColor = 'transparent';
                            }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

      </div>



      {/* SAVINGS GOAL BANNER / CARD (BOTTOM HERO) */}
      <div style={{
        background: 'linear-gradient(135deg, rgba(223, 167, 82, 0.14) 0%, rgba(18, 18, 23, 0.95) 100%)',
        border: '1px solid rgba(223, 167, 82, 0.35)',
        borderRadius: '24px',
        padding: '28px 32px',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '20px',
        boxShadow: 'var(--shadow-card)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', minWidth: 0 }}>
          <div style={{
            width: '52px',
            height: '52px',
            borderRadius: '16px',
            backgroundColor: 'rgba(223, 167, 82, 0.2)',
            border: '1px solid rgba(223, 167, 82, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            boxShadow: '0 0 20px rgba(223, 167, 82, 0.2)'
          }}>
            <Target size={26} color="var(--primary-gold)" />
          </div>
          <div>
            <h3 style={{ fontSize: '1.3rem', fontWeight: 800, margin: '0 0 4px 0', color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
              Save Today, Secure Tomorrow
            </h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', margin: 0 }}>
              A better financial future starts with a plan.
            </p>
          </div>
        </div>

        <button
          onClick={() => navigate('/goals')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 24px',
            backgroundColor: 'var(--primary-gold)',
            color: 'var(--gold-btn-text)',
            border: 'none',
            borderRadius: '14px',
            fontSize: '0.95rem',
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: '0 6px 20px rgba(223, 167, 82, 0.35)',
            transition: 'all 0.2s ease',
            whiteSpace: 'nowrap'
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.backgroundColor = '#EBB663';
            e.currentTarget.style.transform = 'translateY(-1px)';
            e.currentTarget.style.boxShadow = '0 8px 25px rgba(223, 167, 82, 0.45)';
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.backgroundColor = 'var(--primary-gold)';
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 6px 20px rgba(223, 167, 82, 0.35)';
          }}
        >
          <span>Set Savings Goal</span>
          <ArrowRight size={16} strokeWidth={2.8} />
        </button>
      </div>

      {/* MODAL 1: EDIT MONTHLY INCOME */}
      {incomeModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.82)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '20px'
        }} onClick={() => setIncomeModalOpen(false)}>
          <div
            style={{
              width: '100%',
              maxWidth: '380px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid rgba(223, 167, 82, 0.3)',
              borderRadius: '24px',
              padding: '26px',
              boxShadow: 'var(--shadow-card)',
              position: 'relative'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setIncomeModalOpen(false)}
              style={{
                position: 'absolute',
                top: '18px',
                right: '18px',
                background: 'transparent',
                border: 'none',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                padding: '4px'
              }}
            >
              <X size={18} />
            </button>

            <div style={{ marginBottom: '20px' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-primary)' }}>
                Update Monthly Income
              </h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: 0 }}>
                Set your total expected income for {monthLabel}
              </p>
            </div>

            <form onSubmit={handleSaveIncome}>
              <div style={{ marginBottom: '20px' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: 500, color: '#E2E2E8', display: 'block', marginBottom: '8px' }}>
                  Monthly Income (₹)
                </label>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  backgroundColor: '#15151A',
                  border: '1px solid #23232C',
                  borderRadius: '14px',
                  padding: '0 16px',
                  height: '48px'
                }}>
                  <span style={{ color: 'var(--primary-gold)', fontWeight: 700, fontSize: '1.1rem' }}>₹</span>
                  <input
                    type="number"
                    step="any"
                    value={incomeInput}
                    onChange={(e) => setIncomeInput(e.target.value)}
                    required
                    placeholder="30000"
                    autoFocus
                    style={{
                      flex: 1,
                      background: 'transparent',
                      border: 'none',
                      outline: 'none',
                      color: 'var(--text-primary)',
                      fontSize: '1.05rem',
                      fontWeight: 600,
                      padding: 0
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setIncomeModalOpen(false)}
                  style={{
                    flex: 1,
                    height: '46px',
                    backgroundColor: 'var(--bg-muted)',
                    color: 'var(--text-secondary)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '12px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    flex: 1,
                    height: '46px',
                    backgroundColor: 'var(--primary-gold)',
                    color: 'var(--gold-btn-text)',
                    border: 'none',
                    borderRadius: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: '0 4px 15px rgba(223, 167, 82, 0.3)'
                  }}
                >
                  Save Income
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ADD / EDIT CATEGORY */}
      {categoryModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.82)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '20px'
        }} onClick={() => setCategoryModalOpen(false)}>
          <div
            style={{
              width: '100%',
              maxWidth: '440px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid rgba(223, 167, 82, 0.3)',
              borderRadius: '24px',
              padding: '28px',
              boxShadow: 'var(--shadow-card)',
              position: 'relative',
              maxHeight: '90vh',
              overflowY: 'auto'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setCategoryModalOpen(false)}
              style={{
                position: 'absolute',
                top: '18px',
                right: '18px',
                background: 'transparent',
                border: 'none',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                padding: '4px'
              }}
            >
              <X size={18} />
            </button>

            <div style={{ marginBottom: '18px' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-primary)' }}>
                {editingCategory ? 'Edit Category' : 'Add New Category'}
              </h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: 0 }}>
                Set category name, budget amount, and planned target
              </p>
            </div>

            {modalError && (
              <div style={{
                padding: '10px 14px',
                borderRadius: '10px',
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: 'var(--expense)',
                fontSize: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '14px'
              }}>
                <AlertCircle size={16} />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSaveCategory}>
              {/* Category Name */}
              <div style={{ marginBottom: '14px' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: 500, color: '#E2E2E8', display: 'block', marginBottom: '6px' }}>
                  Category Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Food & Dining"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    height: '46px',
                    backgroundColor: '#15151A',
                    border: '1px solid #23232C',
                    borderRadius: '12px',
                    padding: '0 14px',
                    color: 'var(--text-primary)',
                    fontSize: '0.92rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />

                {/* Quick Presets */}
                {!editingCategory && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                    {PRESET_CATEGORY_OPTIONS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => handleSelectPreset(preset)}
                        style={{
                          background: catName === preset.name ? 'rgba(223, 167, 82, 0.15)' : 'var(--border-color)',
                          border: catName === preset.name ? '1px solid var(--primary-gold)' : '1px solid var(--border-color)',
                          color: catName === preset.name ? 'var(--primary-gold)' : '#94A3B8',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '0.74rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                      >
                        <CategoryIcon iconName={preset.icon} color={catName === preset.name ? 'var(--primary-gold)' : '#94A3B8'} size={12} />
                        <span>{preset.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Budget Amount & Planned Amount (2 columns) */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500, color: '#E2E2E8', display: 'block', marginBottom: '6px' }}>
                    Budget Amount (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="6000"
                    value={catBudget}
                    onChange={(e) => setCatBudget(e.target.value)}
                    required
                    style={{
                      width: '100%',
                      height: '46px',
                      backgroundColor: '#15151A',
                      border: '1px solid #23232C',
                      borderRadius: '12px',
                      padding: '0 14px',
                      color: 'var(--text-primary)',
                      fontSize: '0.92rem',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500, color: '#E2E2E8', display: 'block', marginBottom: '6px' }}>
                    Planned Amount (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="5000"
                    value={catPlanned}
                    onChange={(e) => setCatPlanned(e.target.value)}
                    required
                    style={{
                      width: '100%',
                      height: '46px',
                      backgroundColor: '#15151A',
                      border: '1px solid #23232C',
                      borderRadius: '12px',
                      padding: '0 14px',
                      color: 'var(--text-primary)',
                      fontSize: '0.92rem',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>

              {/* Badge Color Swatches */}
              <div style={{ marginBottom: '22px' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: 500, color: '#E2E2E8', display: 'block', marginBottom: '8px' }}>
                  Badge Color
                </label>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {CATEGORY_COLOR_PALETTE.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setCatColor(color)}
                      style={{
                        width: '26px',
                        height: '26px',
                        borderRadius: '50%',
                        backgroundColor: color,
                        border: catColor === color ? '2px solid #FFFFFF' : '2px solid transparent',
                        boxShadow: catColor === color ? `0 0 10px ${color}` : 'none',
                        cursor: 'pointer',
                        padding: 0,
                        transition: 'transform 0.15s ease'
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setCategoryModalOpen(false)}
                  style={{
                    flex: 1,
                    height: '46px',
                    backgroundColor: 'var(--bg-muted)',
                    color: 'var(--text-secondary)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '12px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    flex: 1,
                    height: '46px',
                    backgroundColor: 'var(--primary-gold)',
                    color: 'var(--gold-btn-text)',
                    border: 'none',
                    borderRadius: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: '0 4px 15px rgba(223, 167, 82, 0.3)'
                  }}
                >
                  {editingCategory ? 'Update Category' : 'Add Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: DELETE CONFIRMATION */}
      {deleteConfirmId && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.82)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '20px'
        }} onClick={() => setDeleteConfirmId(null)}>
          <div
            style={{
              width: '100%',
              maxWidth: '360px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '24px',
              padding: '26px',
              textAlign: 'center',
              boxShadow: 'var(--shadow-card)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: '14px',
              backgroundColor: 'rgba(239, 68, 68, 0.15)',
              color: 'var(--expense)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px'
            }}>
              <Trash2 size={24} />
            </div>

            <h3 style={{ fontSize: '1.2rem', fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-primary)' }}>
              Delete Category?
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '0 0 20px 0' }}>
              Are you sure you want to remove this category from {monthLabel}?
            </p>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                onClick={() => setDeleteConfirmId(null)}
                style={{
                  flex: 1,
                  height: '44px',
                  backgroundColor: 'var(--bg-muted)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteCategory(deleteConfirmId)}
                style={{
                  flex: 1,
                  height: '44px',
                  backgroundColor: '#EF4444',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 4px 15px rgba(239, 68, 68, 0.3)'
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}



      {/* MODAL 4: AI BUDGET ADVISOR RECOMMENDATION & CONTROL MODAL */}
      {aiModalOpen && (() => {
        const previewIncome = Math.max(1000, parseFloat(aiIncomeInput) || monthlyIncome || 30000);
        const needsTotal = Math.round(previewIncome * 0.50);
        const wantsTotal = Math.round(previewIncome * 0.30);
        const savingsTotal = Math.round(previewIncome * 0.20);

        return (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '20px'
          }} onClick={() => setAiModalOpen(false)}>
            <div
              style={{
                width: '100%',
                maxWidth: '640px',
                maxHeight: '90vh',
                overflowY: 'auto',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid rgba(223, 167, 82, 0.4)',
                borderRadius: '24px',
                padding: '28px',
                boxShadow: 'var(--shadow-card)',
                position: 'relative'
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Close Button */}
              <button
                onClick={() => setAiModalOpen(false)}
                style={{
                  position: 'absolute',
                  top: '18px',
                  right: '18px',
                  background: 'var(--bg-muted)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-secondary)',
                  borderRadius: '10px',
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
                onMouseOver={(e) => e.currentTarget.style.color = 'var(--text-primary)'}
                onMouseOut={(e) => e.currentTarget.style.color = '#94A3B8'}
              >
                <X size={18} />
              </button>

              {/* Modal Header */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '20px' }}>
                <div style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: '14px',
                  background: 'linear-gradient(135deg, rgba(223, 167, 82, 0.25) 0%, rgba(223, 167, 82, 0.08) 100%)',
                  border: '1px solid rgba(223, 167, 82, 0.45)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <Sparkles size={24} color="var(--primary-gold)" />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.35rem', fontWeight: 800, margin: '0 0 4px 0', color: 'var(--text-primary)' }}>
                    AI Monthly Budget Recommendation
                  </h3>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: 0 }}>
                    50/30/20 Optimal Budget Blueprint & Spending Control for {monthLabel}
                  </p>
                </div>
              </div>

              {/* Monthly Income Input / Quick Presets */}
              <div style={{
                backgroundColor: 'var(--bg-muted)',
                border: '1px solid var(--border-color)',
                borderRadius: '16px',
                padding: '16px 18px',
                marginBottom: '20px'
              }}>
                <label style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', display: 'block', marginBottom: '8px' }}>
                  Target Monthly Income for Recommendation (₹)
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                  <span style={{ color: 'var(--primary-gold)', fontWeight: 800, fontSize: '1.2rem' }}>₹</span>
                  <input
                    type="number"
                    step="any"
                    value={aiIncomeInput}
                    onChange={(e) => setAiIncomeInput(e.target.value)}
                    placeholder="30000"
                    style={{
                      flex: 1,
                      backgroundColor: '#15151A',
                      border: '1px solid #23232C',
                      borderRadius: '10px',
                      padding: '10px 14px',
                      color: 'var(--text-primary)',
                      fontSize: '1.05rem',
                      fontWeight: 700,
                      outline: 'none'
                    }}
                  />
                </div>

                {/* Quick Income Pills */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {['25000', '30000', '50000', '75000', '100000'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAiIncomeInput(preset)}
                      style={{
                        background: aiIncomeInput === preset ? 'rgba(223, 167, 82, 0.18)' : 'var(--border-color)',
                        border: aiIncomeInput === preset ? '1px solid var(--primary-gold)' : '1px solid var(--border-color)',
                        color: aiIncomeInput === preset ? 'var(--primary-gold)' : '#94A3B8',
                        padding: '4px 10px',
                        borderRadius: '8px',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      ₹{parseInt(preset).toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              </div>

              {/* 50 / 30 / 20 Three-Pillar Breakdown Preview */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                gap: '12px',
                marginBottom: '20px'
              }}>
                {/* 1. Needs 50% */}
                <div style={{
                  padding: '14px',
                  borderRadius: '14px',
                  backgroundColor: 'rgba(59, 130, 246, 0.08)',
                  border: '1px solid rgba(59, 130, 246, 0.25)'
                }}>
                  <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#60A5FA', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Needs (50%)
                  </div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', margin: '4px 0 2px' }}>
                    ₹{needsTotal.toLocaleString('en-IN')}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.3 }}>
                    Food, Rent, Utilities, Transport
                  </div>
                </div>

                {/* 2. Wants 30% */}
                <div style={{
                  padding: '14px',
                  borderRadius: '14px',
                  backgroundColor: 'rgba(236, 72, 153, 0.08)',
                  border: '1px solid rgba(236, 72, 153, 0.25)'
                }}>
                  <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#F472B6', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Wants (30%)
                  </div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', margin: '4px 0 2px' }}>
                    ₹{wantsTotal.toLocaleString('en-IN')}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.3 }}>
                    Shopping, Dining, Leisure, Health
                  </div>
                </div>

                {/* 3. Savings 20% */}
                <div style={{
                  padding: '14px',
                  borderRadius: '14px',
                  backgroundColor: 'rgba(34, 197, 94, 0.08)',
                  border: '1px solid rgba(34, 197, 94, 0.25)'
                }}>
                  <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--income)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Savings (20%)
                  </div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--income)', margin: '4px 0 2px' }}>
                    ₹{savingsTotal.toLocaleString('en-IN')}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.3 }}>
                    Emergency reserve & Wealth growth
                  </div>
                </div>
              </div>

              {/* Recommended Category Breakdown List */}
              <div style={{ marginBottom: '20px' }}>
                <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 10px 0' }}>
                  Suggested Category Limits
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '8px' }}>
                  {[
                    { name: 'Food & Dining', pct: '18%', amt: Math.round(previewIncome * 0.18), icon: Utensils, color: 'var(--gold-text)' },
                    { name: 'Rent & Housing', pct: '14%', amt: Math.round(previewIncome * 0.14), icon: Home, color: '#A67B38' },
                    { name: 'Transport & Fuel', pct: '10%', amt: Math.round(previewIncome * 0.10), icon: Car, color: '#3B82F6' },
                    { name: 'Utilities & Bills', pct: '8%', amt: Math.round(previewIncome * 0.08), icon: Zap, color: '#F59E0B' },
                    { name: 'Shopping & Gear', pct: '10%', amt: Math.round(previewIncome * 0.10), icon: ShoppingBag, color: '#EC4899' },
                    { name: 'Health & Fitness', pct: '7%', amt: Math.round(previewIncome * 0.07), icon: HeartPulse, color: 'var(--income)' },
                    { name: 'Entertainment', pct: '7%', amt: Math.round(previewIncome * 0.07), icon: Film, color: '#8B5CF6' },
                    { name: 'Other Discretionary', pct: '6%', amt: Math.round(previewIncome * 0.06), icon: MoreHorizontal, color: 'var(--text-muted)' },
                  ].map((cat, idx) => {
                    const IconComp = cat.icon;
                    return (
                      <div key={idx} style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 12px',
                        borderRadius: '10px',
                        backgroundColor: 'var(--bg-muted)',
                        border: '1px solid var(--border-color)'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <IconComp size={15} color={cat.color} />
                          <span style={{ fontSize: '0.82rem', color: 'var(--text-primary)', fontWeight: 500 }}>{cat.name}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                            ₹{cat.amt.toLocaleString('en-IN')}
                          </span>
                          <span style={{ fontSize: '0.74rem', color: cat.color, fontWeight: 700 }}>
                            {cat.pct}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>



              {/* Modal Actions */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setAiModalOpen(false)}
                  style={{
                    flex: '1 1 120px',
                    height: '46px',
                    backgroundColor: 'var(--bg-muted)',
                    color: 'var(--text-secondary)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '12px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Close
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAiModalOpen(false);
                    navigate('/chatbot');
                  }}
                  style={{
                    flex: '1 1 150px',
                    height: '46px',
                    backgroundColor: 'var(--bg-muted)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px'
                  }}
                >
                  <Bot size={16} color="var(--primary-gold)" />
                  <span>Chat with Advisor</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleApplyAiBudget()}
                  style={{
                    flex: '2 1 200px',
                    height: '46px',
                    backgroundColor: 'var(--primary-gold)',
                    color: 'var(--gold-btn-text)',
                    border: 'none',
                    borderRadius: '12px',
                    fontWeight: 700,
                    fontSize: '0.92rem',
                    cursor: 'pointer',
                    boxShadow: '0 4px 18px rgba(223, 167, 82, 0.35)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px'
                  }}
                >
                  <Sparkles size={16} />
                  <span>Apply AI Recommended Budget</span>
                </button>
              </div>

            </div>
          </div>
        );
      })()}

    </div>
  );
}
