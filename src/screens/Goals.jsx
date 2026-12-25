import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus,
  Target,
  Wallet,
  TrendingUp,
  Clock,
  Trophy,
  MoreVertical,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  X,
  ChevronDown,
  Gamepad2,
  Monitor,
  Smartphone,
  Plane,
  Home,
  ShieldCheck,
  GraduationCap,
  Car,
  Layers,
  Sparkles,
  ArrowRight,
  PlusCircle
} from 'lucide-react';
import {
  goalService,
  GOAL_CATEGORIES,
  GOAL_CATEGORY_ICONS
} from '../services/goalService';

// Icon Renderer Helper
function GoalIconRenderer({ iconName, size = 20, color = 'var(--primary-gold)' }) {
  const map = {
    Gamepad2,
    Monitor,
    Smartphone,
    Plane,
    Home,
    ShieldCheck,
    GraduationCap,
    Car,
    Target,
    Layers,
    Trophy,
    Wallet
  };

  const IconComponent = map[iconName] || Target;
  return <IconComponent size={size} color={color} />;
}

// Dynamic Amount auto-scaling component to prevent overflow
function DynamicGoalAmount({ amount, color = 'var(--text-primary)', maxFontSize = 1.35, minFontSize = 0.85 }) {
  const containerRef = useRef(null);
  const textRef = useRef(null);
  const [fontSize, setFontSize] = useState(`${maxFontSize}rem`);

  const formatVal = (val) => {
    const num = parseFloat(val) || 0;
    const absVal = Math.abs(num);
    const formatted = absVal.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    return num < 0 ? `-₹${formatted}` : `₹${formatted}`;
  };

  const formattedAmount = formatVal(amount);

  useEffect(() => {
    const adjustFontSize = () => {
      if (!containerRef.current || !textRef.current) return;
      const containerWidth = containerRef.current.clientWidth;
      if (containerWidth <= 0) return;

      let currentSizePx = maxFontSize * 16;
      if (formattedAmount.length > 18) {
        currentSizePx = Math.min(currentSizePx, 13);
      } else if (formattedAmount.length > 14) {
        currentSizePx = Math.min(currentSizePx, 16);
      } else if (formattedAmount.length > 10) {
        currentSizePx = Math.min(currentSizePx, 18);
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
      <span
        ref={textRef}
        className="font-numeric"
        style={{
          fontSize,
          fontWeight: 700,
          color,
          whiteSpace: 'nowrap',
          lineHeight: 1.15,
          display: 'inline-block',
          letterSpacing: '-0.02em',
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          fontVariantNumeric: 'tabular-nums',
          fontFeatureSettings: "'tnum' 1, 'cv01' 1, 'cv02' 1",
          transition: 'font-size 0.15s ease'
        }}
        title={formattedAmount}
      >
        {formattedAmount}
      </span>
    </div>
  );
}

export default function Goals() {
  const [goals, setGoals] = useState([]);
  const [sortBy, setSortBy] = useState('date_asc');
  const [activeMenuId, setActiveMenuId] = useState(null);

  // Modals state
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null); // null for create, goal obj for edit
  const [addMoneyModalGoal, setAddMoneyModalGoal] = useState(null);
  const [amountToAdd, setAmountToAdd] = useState('');
  const [deleteConfirmGoal, setDeleteConfirmGoal] = useState(null);

  // Create/Edit form state
  const [formName, setFormName] = useState('');
  const [formTargetAmount, setFormTargetAmount] = useState('');
  const [formCurrentAmount, setFormCurrentAmount] = useState('');
  const [formTargetDate, setFormTargetDate] = useState('');
  const [formCategory, setFormCategory] = useState('Gaming PC');
  const [formIcon, setFormIcon] = useState('Gamepad2');
  const [formError, setFormError] = useState('');

  const menuRef = useRef(null);

  const loadGoals = () => {
    const data = goalService.getGoals();
    setGoals(data || []);
  };

  useEffect(() => {
    loadGoals();
    const unsubscribe = goalService.subscribe(() => {
      loadGoals();
    });
    return () => unsubscribe();
  }, []);

  // Close card action menu on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setActiveMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const formatCurrency = (amount) => {
    const val = parseFloat(amount) || 0;
    const absVal = Math.abs(val);
    const formatted = absVal.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    return val < 0 ? `-₹${formatted}` : `₹${formatted}`;
  };

  const formatDateDisplay = (dateString) => {
    if (!dateString) return 'No Date';
    const parts = dateString.split('-');
    if (parts.length === 3) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthIdx = parseInt(parts[1], 10) - 1;
      const monthName = months[monthIdx] || parts[1];
      return `${parseInt(parts[2], 10)} ${monthName} ${parts[0]}`;
    }
    return dateString;
  };

  // Compute status for a goal
  const getGoalStatus = (goal) => {
    const target = parseFloat(goal.targetAmount) || 1;
    const current = parseFloat(goal.currentAmount) || 0;
    const progress = (current / target) * 100;

    if (current >= target) {
      return { label: 'Completed', color: 'var(--income)', icon: Trophy, bg: 'rgba(34, 197, 94, 0.12)', border: 'rgba(34, 197, 94, 0.3)' };
    }

    if (goal.targetDate) {
      const targetDate = new Date(goal.targetDate);
      const now = new Date();
      if (targetDate < now && current < target) {
        return { label: 'Behind', color: 'var(--expense)', icon: AlertTriangle, bg: 'rgba(239, 68, 68, 0.12)', border: 'rgba(239, 68, 68, 0.3)' };
      }
    }

    if (progress >= 40) {
      return { label: 'On Track', color: 'var(--income)', icon: CheckCircle2, bg: 'rgba(34, 197, 94, 0.12)', border: 'rgba(34, 197, 94, 0.3)' };
    } else if (progress >= 20) {
      return { label: 'Needs Attention', color: '#F59E0B', icon: AlertCircle, bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.3)' };
    } else {
      return { label: 'Behind', color: 'var(--expense)', icon: AlertTriangle, bg: 'rgba(239, 68, 68, 0.12)', border: 'rgba(239, 68, 68, 0.3)' };
    }
  };

  // Monthly required calculation
  const getMonthlyRequired = (goal) => {
    const target = parseFloat(goal.targetAmount) || 0;
    const current = parseFloat(goal.currentAmount) || 0;
    const remaining = Math.max(0, target - current);

    if (remaining <= 0) return 0;
    if (!goal.targetDate) return remaining;

    const parts = goal.targetDate.split('-');
    if (parts.length < 2) return remaining;

    const targetYear = parseInt(parts[0], 10);
    const targetMonth = parseInt(parts[1], 10);
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    const monthsDiff = (targetYear - currentYear) * 12 + (targetMonth - currentMonth);
    const monthsRemaining = Math.max(1, monthsDiff);

    return Math.round(remaining / monthsRemaining);
  };

  // Summary Metrics
  const summary = useMemo(() => {
    let totalTargetAmount = 0;
    let totalSaved = 0;
    let completedGoals = 0;

    goals.forEach(g => {
      const target = parseFloat(g.targetAmount) || 0;
      const saved = parseFloat(g.currentAmount) || 0;
      totalTargetAmount += target;
      totalSaved += saved;
      if (saved >= target && target > 0) {
        completedGoals += 1;
      }
    });

    const totalRemaining = Math.max(0, totalTargetAmount - totalSaved);

    return {
      totalGoals: goals.length,
      totalTargetAmount,
      totalSaved,
      totalRemaining,
      completedGoals
    };
  }, [goals]);

  // Sorted Goals
  const sortedGoals = useMemo(() => {
    return [...goals].sort((a, b) => {
      if (sortBy === 'date_asc') {
        return (a.targetDate || '').localeCompare(b.targetDate || '');
      }
      if (sortBy === 'date_desc') {
        return (b.targetDate || '').localeCompare(a.targetDate || '');
      }
      if (sortBy === 'progress_desc') {
        const progA = ((a.currentAmount || 0) / (a.targetAmount || 1));
        const progB = ((b.currentAmount || 0) / (b.targetAmount || 1));
        return progB - progA;
      }
      if (sortBy === 'progress_asc') {
        const progA = ((a.currentAmount || 0) / (a.targetAmount || 1));
        const progB = ((b.currentAmount || 0) / (b.targetAmount || 1));
        return progA - progB;
      }
      if (sortBy === 'target_desc') {
        return (parseFloat(b.targetAmount) || 0) - (parseFloat(a.targetAmount) || 0);
      }
      if (sortBy === 'target_asc') {
        return (parseFloat(a.targetAmount) || 0) - (parseFloat(b.targetAmount) || 0);
      }
      if (sortBy === 'name_asc') {
        return (a.name || '').localeCompare(b.name || '');
      }
      return 0;
    });
  }, [goals, sortBy]);

  // Modal Handlers
  const handleOpenCreateModal = () => {
    setEditingGoal(null);
    setFormName('');
    setFormTargetAmount('');
    setFormCurrentAmount('0');
    setFormTargetDate('2026-12-31');
    setFormCategory('Gaming PC');
    setFormIcon('Gamepad2');
    setFormError('');
    setGoalModalOpen(true);
  };

  const handleOpenEditModal = (goal) => {
    setActiveMenuId(null);
    setEditingGoal(goal);
    setFormName(goal.name || '');
    setFormTargetAmount(String(goal.targetAmount || ''));
    setFormCurrentAmount(String(goal.currentAmount || '0'));
    setFormTargetDate(goal.targetDate || '');
    setFormCategory(goal.category || 'Other');
    setFormIcon(goal.icon || GOAL_CATEGORY_ICONS[goal.category] || 'Target');
    setFormError('');
    setGoalModalOpen(true);
  };

  const handleSaveGoal = (e) => {
    e.preventDefault();
    if (!formName.trim()) {
      setFormError('Please enter a goal name');
      return;
    }
    const target = parseFloat(formTargetAmount);
    if (isNaN(target) || target <= 0) {
      setFormError('Please enter a valid target amount greater than 0');
      return;
    }

    const current = parseFloat(formCurrentAmount) || 0;

    const goalPayload = {
      name: formName.trim(),
      category: formCategory,
      icon: formIcon || GOAL_CATEGORY_ICONS[formCategory] || 'Target',
      targetAmount: target,
      currentAmount: current,
      targetDate: formTargetDate
    };

    if (editingGoal) {
      goalService.updateGoal(editingGoal.id, goalPayload);
    } else {
      goalService.addGoal(goalPayload);
    }

    setGoalModalOpen(false);
  };

  const handleOpenAddMoney = (goal) => {
    setActiveMenuId(null);
    setAddMoneyModalGoal(goal);
    setAmountToAdd('');
  };

  const handleConfirmAddMoney = (e) => {
    e.preventDefault();
    const val = parseFloat(amountToAdd);
    if (!isNaN(val) && val > 0 && addMoneyModalGoal) {
      goalService.addMoneyToGoal(addMoneyModalGoal.id, val);
      setAddMoneyModalGoal(null);
      setAmountToAdd('');
    }
  };

  const handleDeleteGoal = (goal) => {
    setActiveMenuId(null);
    setDeleteConfirmGoal(goal);
  };

  const handleConfirmDelete = () => {
    if (deleteConfirmGoal) {
      goalService.deleteGoal(deleteConfirmGoal.id);
      setDeleteConfirmGoal(null);
    }
  };

  return (
    <div className="container page-container animate-fade-in" style={{ paddingBottom: '70px' }}>

      {/* 1. PAGE HEADER */}
      <div className="flex justify-between items-center" style={{ flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
        <div style={{ minWidth: 0 }}>
          <h2 style={{ fontSize: 'clamp(1.5rem, 2.5vw, 2.1rem)', margin: 0, marginBottom: '4px' }}>
            Goals
          </h2>
          <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-secondary)' }}>
            Turn your dreams into plans
          </p>
        </div>

        <button
          onClick={handleOpenCreateModal}
          className="btn btn-primary"
          style={{
            padding: '10px 22px',
            fontSize: '0.95rem',
            fontWeight: 700,
            background: 'linear-gradient(135deg, #F4CE64 0%, #D49D4F 100%)',
            color: 'var(--gold-btn-text)',
            border: 'none',
            borderRadius: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: '0 4px 16px rgba(212, 157, 79, 0.25)',
            cursor: 'pointer',
            flexShrink: 0
          }}
        >
          <Plus size={18} strokeWidth={2.5} />
          <span>Create Goal</span>
        </button>
      </div>

      {/* 2. TOP HORIZONTAL SUMMARY CARD */}
      <div
        className="glass glass-card"
        style={{
          borderRadius: '16px',
          padding: '24px 28px',
          marginBottom: '36px',
          border: '1px solid rgba(212, 157, 79, 0.22)',
          boxShadow: 'var(--shadow-card)',
          width: '100%',
          boxSizing: 'border-box'
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '24px',
            alignItems: 'center'
          }}
        >
          {/* Total Goals */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
            <div style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              background: 'rgba(212, 157, 79, 0.12)',
              border: '1px solid rgba(212, 157, 79, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <Target size={20} color="var(--primary-gold)" />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500, display: 'block' }}>
                Total Goals
              </span>
              <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em', lineHeight: 1.2 }}>
                {summary.totalGoals}
              </div>
            </div>
          </div>

          {/* Total Target Amount */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
            <div style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              background: 'rgba(212, 157, 79, 0.12)',
              border: '1px solid rgba(212, 157, 79, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <Wallet size={20} color="var(--primary-gold)" />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500, display: 'block' }}>
                Total Target Amount
              </span>
              <div style={{ width: '100%' }}>
                <DynamicGoalAmount amount={summary.totalTargetAmount} color="var(--text-primary)" maxFontSize={1.35} minFontSize={0.85} />
              </div>
            </div>
          </div>

          {/* Total Saved */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
            <div style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              background: 'rgba(34, 197, 94, 0.12)',
              border: '1px solid rgba(34, 197, 94, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <TrendingUp size={20} color="#22C55E" />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500, display: 'block' }}>
                Total Saved
              </span>
              <div style={{ width: '100%' }}>
                <DynamicGoalAmount amount={summary.totalSaved} color="var(--primary-gold)" maxFontSize={1.35} minFontSize={0.85} />
              </div>
            </div>
          </div>

          {/* Total Remaining */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
            <div style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              background: 'rgba(245, 158, 11, 0.12)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <Clock size={20} color="#F59E0B" />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500, display: 'block' }}>
                Total Remaining
              </span>
              <div style={{ width: '100%' }}>
                <DynamicGoalAmount amount={summary.totalRemaining} color="#CBD5E1" maxFontSize={1.35} minFontSize={0.85} />
              </div>
            </div>
          </div>

          {/* Completed Goals */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
            <div style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              background: 'rgba(212, 157, 79, 0.12)',
              border: '1px solid rgba(212, 157, 79, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <Trophy size={20} color="var(--primary-gold)" />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500, display: 'block' }}>
                Completed Goals
              </span>
              <div className="font-numeric" style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--income)', letterSpacing: '-0.02em', lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}>
                {summary.completedGoals}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. YOUR GOALS SECTION HEADER & CONTROLS */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
          flexWrap: 'wrap',
          gap: '12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Your Goals
          </h3>
          <span style={{
            fontSize: '0.78rem',
            fontWeight: 700,
            padding: '2px 8px',
            borderRadius: '12px',
            background: 'rgba(212, 157, 79, 0.15)',
            color: 'var(--primary-gold)',
            border: '1px solid rgba(212, 157, 79, 0.25)'
          }}>
            {goals.length}
          </span>
        </div>

        {/* Sort By Dropdown */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'nowrap' }}>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 500, whiteSpace: 'nowrap', flexShrink: 0 }}>Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            style={{
              width: 'auto',
              minWidth: '170px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              padding: '6px 12px',
              color: 'var(--text-primary)',
              fontSize: '0.85rem',
              fontWeight: 600,
              outline: 'none',
              cursor: 'pointer'
            }}
          >
            <option value="date_asc">Earliest Target Date</option>
            <option value="date_desc">Latest Target Date</option>
            <option value="progress_desc">Highest Progress %</option>
            <option value="progress_asc">Lowest Progress %</option>
            <option value="target_desc">Highest Target Amount</option>
            <option value="target_asc">Lowest Target Amount</option>
            <option value="name_asc">Name (A-Z)</option>
          </select>
        </div>
      </div>

      {/* 4. GOALS RESPONSIVE GRID */}
      {sortedGoals.length === 0 ? (
        <div
          className="glass glass-card"
          style={{
            padding: '60px 20px',
            textAlign: 'center',
            borderRadius: '16px',
            border: '1px dashed rgba(212, 157, 79, 0.3)'
          }}
        >
          <div style={{
            width: '60px',
            height: '60px',
            borderRadius: '16px',
            background: 'rgba(212, 157, 79, 0.1)',
            border: '1px solid rgba(212, 157, 79, 0.25)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px'
          }}>
            <Target size={30} color="var(--primary-gold)" />
          </div>
          <h3 style={{ margin: '0 0 8px 0', fontSize: '1.2rem', color: 'var(--text-primary)' }}>No goals created yet</h3>
          <p style={{ margin: '0 0 20px 0', fontSize: '0.9rem', color: 'var(--text-secondary)', maxWidth: '380px', marginInline: 'auto' }}>
            Set a target for your gaming PC, dream vacation, or emergency fund to start tracking your progress.
          </p>
          <button
            onClick={handleOpenCreateModal}
            className="btn btn-primary"
            style={{
              padding: '10px 24px',
              fontSize: '0.92rem',
              fontWeight: 700,
              background: 'linear-gradient(135deg, #F4CE64 0%, #D49D4F 100%)',
              color: 'var(--gold-btn-text)',
              border: 'none',
              borderRadius: '10px'
            }}
          >
            <Plus size={16} /> Create Your First Goal
          </button>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
            gap: '20px'
          }}
        >
          {sortedGoals.map((goal) => {
            const target = parseFloat(goal.targetAmount) || 1;
            const current = parseFloat(goal.currentAmount) || 0;
            const remaining = Math.max(0, target - current);
            const progress = Math.min(100, Math.round((current / target) * 100));
            const status = getGoalStatus(goal);
            const monthlyReq = getMonthlyRequired(goal);
            const isMenuOpen = activeMenuId === goal.id;

            return (
              <div
                key={goal.id}
                className="glass glass-card"
                style={{
                  borderRadius: '16px',
                  padding: '22px 24px',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  minHeight: '340px',
                  position: 'relative',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
                  transition: 'transform 0.2s ease, border-color 0.2s ease',
                  overflow: 'visible'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(212, 157, 79, 0.35)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'var(--border-color)';
                }}
              >
                {/* Top Row: Icon + Name & Category + Three-dot Menu */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '18px', position: 'relative' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0, flex: 1, marginRight: '8px' }}>
                    <div style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '12px',
                      background: 'rgba(212, 157, 79, 0.12)',
                      border: '1px solid rgba(212, 157, 79, 0.3)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <GoalIconRenderer iconName={goal.icon} size={22} color="var(--primary-gold)" />
                    </div>

                    <div style={{ minWidth: 0, flex: 1 }}>
                      <h4
                        style={{
                          margin: 0,
                          fontSize: '1.12rem',
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}
                        title={goal.name}
                      >
                        {goal.name}
                      </h4>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500, display: 'block', marginTop: '2px' }}>
                        {goal.category || 'Goal'}
                      </span>
                    </div>
                  </div>

                  {/* Three-dot menu button */}
                  <div style={{ position: 'relative' }}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveMenuId(isMenuOpen ? null : goal.id);
                      }}
                      style={{
                        background: 'var(--bg-muted)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '8px',
                        color: 'var(--text-secondary)',
                        padding: '6px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.15s ease'
                      }}
                      aria-label="Goal Options"
                    >
                      <MoreVertical size={16} />
                    </button>

                    {/* Menu Dropdown */}
                    {isMenuOpen && (
                      <div
                        ref={menuRef}
                        className="animate-scale-up"
                        style={{
                          position: 'absolute',
                          top: '100%',
                          right: 0,
                          marginTop: '6px',
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid rgba(212, 157, 79, 0.3)',
                          borderRadius: '10px',
                          padding: '6px',
                          zIndex: 50,
                          minWidth: '130px',
                          boxShadow: 'var(--shadow-card)'
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(goal)}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '8px 10px',
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--text-primary)',
                            fontSize: '0.82rem',
                            fontWeight: 600,
                            borderRadius: '6px',
                            cursor: 'pointer',
                            textAlign: 'left'
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(212, 157, 79, 0.15)'}
                          onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                        >
                          <Pencil size={13} color="var(--primary-gold)" />
                          <span>Edit Goal</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteGoal(goal)}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '8px 10px',
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--expense)',
                            fontSize: '0.82rem',
                            fontWeight: 600,
                            borderRadius: '6px',
                            cursor: 'pointer',
                            textAlign: 'left'
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.15)'}
                          onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                        >
                          <Trash2 size={13} color="#EF4444" />
                          <span>Delete</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Amount Row & Progress Percentage */}
                <div style={{ marginBottom: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', minWidth: 0 }}>
                      <span className="font-numeric" style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>
                        {formatCurrency(current)}
                      </span>
                      <span className="font-numeric" style={{ fontSize: '0.9rem', color: 'var(--text-muted)', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                        / {formatCurrency(target)}
                      </span>
                    </div>
                    <span className="font-numeric" style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--primary-gold)', fontVariantNumeric: 'tabular-nums' }}>
                      {progress}%
                    </span>
                  </div>

                  {/* Horizontal Progress Bar */}
                  <div style={{
                    width: '100%',
                    height: '7px',
                    backgroundColor: 'var(--bg-muted)',
                    borderRadius: '4px',
                    overflow: 'hidden'
                  }}>
                    <div style={{
                      width: `${progress}%`,
                      height: '100%',
                      background: progress >= 100
                        ? 'linear-gradient(90deg, #10B981, #22C55E)'
                        : 'linear-gradient(90deg, rgba(223, 167, 82, 0.6), var(--primary-gold))',
                      borderRadius: '4px',
                      transition: 'width 0.4s ease'
                    }} />
                  </div>
                </div>

                {/* Goal Info Row: Target Date, Remaining, Monthly Req */}
                <div style={{
                  padding: '12px 14px',
                  backgroundColor: 'var(--bg-muted)',
                  borderRadius: '10px',
                  border: '1px solid var(--border-color)',
                  marginBottom: '16px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Target Date</span>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                      {formatDateDisplay(goal.targetDate)}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: monthlyReq > 0 ? '6px' : 0 }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Remaining</span>
                    <span className="font-numeric" style={{ fontSize: '0.82rem', color: remaining > 0 ? '#CBD5E1' : '#22C55E', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                      {remaining > 0 ? formatCurrency(remaining) : 'Goal Achieved!'}
                    </span>
                  </div>
                  {monthlyReq > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Monthly Need</span>
                      <span className="font-numeric" style={{ fontSize: '0.82rem', color: 'var(--primary-gold)', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                        {formatCurrency(monthlyReq)} / mo
                      </span>
                    </div>
                  )}
                </div>

                {/* Status & CTA Row */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                  {/* Status Badge */}
                  <div style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 10px',
                    borderRadius: '20px',
                    backgroundColor: status.bg,
                    border: `1px solid ${status.border}`,
                    color: status.color,
                    fontSize: '0.78rem',
                    fontWeight: 700
                  }}>
                    <span style={{
                      width: '7px',
                      height: '7px',
                      borderRadius: '50%',
                      backgroundColor: status.color,
                      display: 'inline-block'
                    }} />
                    <span>{status.label}</span>
                  </div>

                  {/* + Add Money CTA */}
                  <button
                    type="button"
                    onClick={() => handleOpenAddMoney(goal)}
                    style={{
                      background: 'rgba(212, 157, 79, 0.12)',
                      border: '1px solid rgba(212, 157, 79, 0.4)',
                      borderRadius: '8px',
                      color: 'var(--primary-gold)',
                      padding: '7px 14px',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      transition: 'all 0.2s ease',
                      flexShrink: 0
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = 'rgba(212, 157, 79, 0.25)';
                      e.currentTarget.style.borderColor = 'var(--primary-gold)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'rgba(212, 157, 79, 0.12)';
                      e.currentTarget.style.borderColor = 'rgba(212, 157, 79, 0.4)';
                    }}
                  >
                    <Plus size={14} strokeWidth={2.5} />
                    <span>Add Money</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. CREATE / EDIT GOAL MODAL */}
      {goalModalOpen && (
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
          onClick={() => setGoalModalOpen(false)}
        >
          <div
            className="glass-card animate-scale-up"
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid rgba(212, 157, 79, 0.3)',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '480px',
              padding: '28px',
              boxShadow: 'var(--shadow-card)',
              position: 'relative',
              maxHeight: '90vh',
              overflowY: 'auto'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  background: 'rgba(212, 157, 79, 0.12)',
                  border: '1px solid var(--primary-gold)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <Target size={20} color="var(--primary-gold)" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {editingGoal ? 'Edit Goal' : 'Create Goal'}
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {editingGoal ? 'Update your goal target and progress details' : 'Define a savings milestone to turn dreams into reality'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setGoalModalOpen(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  padding: '4px'
                }}
              >
                <X size={20} />
              </button>
            </div>

            {formError && (
              <div style={{
                padding: '10px 14px',
                borderRadius: '8px',
                backgroundColor: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: 'var(--expense)',
                fontSize: '0.85rem',
                marginBottom: '16px'
              }}>
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveGoal}>
              {/* Goal Name */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  Goal Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Gaming PC, New Phone, Vacation"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    backgroundColor: 'var(--bg-muted)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    color: 'var(--text-primary)',
                    fontSize: '0.95rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* Target Amount & Current Saved Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    Target Amount (₹) *
                  </label>
                  <div style={{ position: 'relative' }}>
                    <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--primary-gold)', fontWeight: 700 }}>
                      ₹
                    </span>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      placeholder="100000"
                      value={formTargetAmount}
                      onChange={(e) => setFormTargetAmount(e.target.value)}
                      required
                      style={{
                        width: '100%',
                        backgroundColor: 'var(--bg-muted)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '8px',
                        padding: '10px 12px 10px 28px',
                        color: 'var(--text-primary)',
                        fontSize: '0.95rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    Current Saved (₹)
                  </label>
                  <div style={{ position: 'relative' }}>
                    <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--income)', fontWeight: 700 }}>
                      ₹
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="30000"
                      value={formCurrentAmount}
                      onChange={(e) => setFormCurrentAmount(e.target.value)}
                      style={{
                        width: '100%',
                        backgroundColor: 'var(--bg-muted)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '8px',
                        padding: '10px 12px 10px 28px',
                        color: 'var(--text-primary)',
                        fontSize: '0.95rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Category & Icon Picker */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    Category
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => {
                      const cat = e.target.value;
                      setFormCategory(cat);
                      if (GOAL_CATEGORY_ICONS[cat]) {
                        setFormIcon(GOAL_CATEGORY_ICONS[cat]);
                      }
                    }}
                    style={{
                      width: '100%',
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      color: 'var(--text-primary)',
                      fontSize: '0.92rem',
                      outline: 'none',
                      cursor: 'pointer',
                      boxSizing: 'border-box'
                    }}
                  >
                    {GOAL_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    Icon
                  </label>
                  <select
                    value={formIcon}
                    onChange={(e) => setFormIcon(e.target.value)}
                    style={{
                      width: '100%',
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      color: 'var(--text-primary)',
                      fontSize: '0.92rem',
                      outline: 'none',
                      cursor: 'pointer',
                      boxSizing: 'border-box'
                    }}
                  >
                    <option value="Gamepad2">🎮 Gamepad</option>
                    <option value="Monitor">🖥️ PC / Monitor</option>
                    <option value="Smartphone">📱 Phone / Device</option>
                    <option value="Plane">✈️ Travel / Flight</option>
                    <option value="Home">🏠 House / Home</option>
                    <option value="Car">🚗 Vehicle</option>
                    <option value="ShieldCheck">🛡️ Emergency / Safety</option>
                    <option value="GraduationCap">🎓 Education</option>
                    <option value="Target">🎯 General Target</option>
                    <option value="Trophy">🏆 Milestone</option>
                  </select>
                </div>
              </div>

              {/* Target Date */}
              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  Target Date *
                </label>
                <input
                  type="date"
                  value={formTargetDate}
                  onChange={(e) => setFormTargetDate(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    backgroundColor: 'var(--bg-muted)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    color: 'var(--text-primary)',
                    fontSize: '0.95rem',
                    colorScheme: 'dark',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setGoalModalOpen(false)}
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
                  {editingGoal ? 'Save Changes' : 'Create Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. ADD MONEY MODAL */}
      {addMoneyModalGoal && (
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
          onClick={() => setAddMoneyModalGoal(null)}
        >
          <div
            className="glass-card animate-scale-up"
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid rgba(212, 157, 79, 0.3)',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '430px',
              padding: '28px',
              boxShadow: 'var(--shadow-card)',
              position: 'relative'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  background: 'rgba(34, 197, 94, 0.12)',
                  border: '1px solid #22C55E',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <TrendingUp size={20} color="#22C55E" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Add Money
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {addMoneyModalGoal.name}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAddMoneyModalGoal(null)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  padding: '4px'
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Current Status Info */}
            <div style={{
              padding: '14px',
              borderRadius: '10px',
              backgroundColor: 'var(--bg-muted)',
              border: '1px solid var(--border-color)',
              marginBottom: '20px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Current Saved</span>
                <span className="font-numeric" style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>
                  {formatCurrency(addMoneyModalGoal.currentAmount)}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Target Goal</span>
                <span className="font-numeric" style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--primary-gold)', fontVariantNumeric: 'tabular-nums' }}>
                  {formatCurrency(addMoneyModalGoal.targetAmount)}
                </span>
              </div>
            </div>

            <form onSubmit={handleConfirmAddMoney}>
              {/* Amount to Add */}
              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Amount to Add (₹) *
                </label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--primary-gold)', fontWeight: 700, fontSize: '1.1rem' }}>
                    ₹
                  </span>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    placeholder="e.g. 5000"
                    value={amountToAdd}
                    onChange={(e) => setAmountToAdd(e.target.value)}
                    autoFocus
                    required
                    style={{
                      width: '100%',
                      backgroundColor: 'var(--bg-muted)',
                      border: '1px solid rgba(212, 157, 79, 0.35)',
                      borderRadius: '10px',
                      padding: '12px 14px 12px 34px',
                      color: 'var(--text-primary)',
                      fontSize: '1.1rem',
                      fontWeight: 600,
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>

              {/* Quick Select Chips */}
              <div style={{ marginBottom: '24px' }}>
                <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '8px', fontWeight: 500 }}>
                  Quick add presets:
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {[1000, 5000, 10000, 25000, 50000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmountToAdd(preset.toString())}
                      className="font-numeric"
                      style={{
                        background: amountToAdd === preset.toString() ? 'rgba(212, 157, 79, 0.25)' : 'var(--border-color)',
                        border: amountToAdd === preset.toString() ? '1px solid var(--primary-gold)' : '1px solid var(--border-color)',
                        borderRadius: '6px',
                        color: amountToAdd === preset.toString() ? 'var(--primary-gold)' : '#CBD5E1',
                        padding: '4px 10px',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        fontVariantNumeric: 'tabular-nums',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      +₹{preset.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setAddMoneyModalGoal(null)}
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
                  Confirm
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. DELETE CONFIRMATION MODAL */}
      {deleteConfirmGoal && (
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
          onClick={() => setDeleteConfirmGoal(null)}
        >
          <div
            className="glass-card animate-scale-up"
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '400px',
              padding: '28px',
              boxShadow: 'var(--shadow-card)',
              position: 'relative'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid #EF4444',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Trash2 size={20} color="#EF4444" />
              </div>
              <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Delete Goal?
              </h3>
            </div>

            <p style={{ margin: '0 0 24px 0', fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Are you sure you want to delete <strong style={{ color: 'var(--text-primary)' }}>"{deleteConfirmGoal.name}"</strong>? This action cannot be undone.
            </p>

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setDeleteConfirmGoal(null)}
                className="btn btn-secondary"
                style={{ padding: '10px 18px', fontSize: '0.9rem' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                style={{
                  padding: '10px 22px',
                  fontSize: '0.9rem',
                  fontWeight: 700,
                  background: '#EF4444',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer'
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
