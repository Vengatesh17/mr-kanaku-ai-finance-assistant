import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Sparkles,
  TrendingUp,
  ShieldCheck,
  Zap,
  CheckCircle2,
  DollarSign,
  PieChart,
  ArrowRight,
  Calculator,
  RefreshCw
} from 'lucide-react';
import AiAdvisorLogo from './AiAdvisorLogo';
import { budgetService } from '../services/budgetService';
import { transactionService } from '../services/transactionService';

export default function AiIncomeBudgetModal({
  isOpen,
  onClose,
  initialIncome = 30000,
  onApplySuccess
}) {
  const navigate = useNavigate();
  const now = new Date();
  const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthName = now.toLocaleString('default', { month: 'long', year: 'numeric' });

  const [income, setIncome] = useState(initialIncome || 30000);
  const [allocationMode, setAllocationMode] = useState('50-30-20'); // '50-30-20' | '60-20-20' | '40-30-30'
  const [isApplying, setIsApplying] = useState(false);
  const [showAppliedToast, setShowAppliedToast] = useState(false);

  useEffect(() => {
    if (initialIncome && initialIncome > 0) {
      setIncome(initialIncome);
    }
  }, [initialIncome, isOpen]);

  if (!isOpen) return null;

  const validIncome = parseFloat(income) || 0;

  // Ratios based on allocationMode
  const getRatios = () => {
    switch (allocationMode) {
      case '60-20-20':
        return { needsRatio: 0.60, wantsRatio: 0.20, savingsRatio: 0.20, label: '60/20/20 High-Needs Rule' };
      case '40-30-30':
        return { needsRatio: 0.40, wantsRatio: 0.30, savingsRatio: 0.30, label: '40/30/30 High-Growth Rule' };
      default:
        return { needsRatio: 0.50, wantsRatio: 0.30, savingsRatio: 0.20, label: '50/30/20 Classic FinTech Rule' };
    }
  };

  const { needsRatio, wantsRatio, savingsRatio, label } = getRatios();

  const needsAmount = Math.round(validIncome * needsRatio);
  const wantsAmount = Math.round(validIncome * wantsRatio);
  const savingsAmount = Math.round(validIncome * savingsRatio);

  // Category specific breakdown
  const categoryAllocations = [
    {
      name: 'Housing & Rent',
      type: 'Needs',
      amount: Math.round(validIncome * (needsRatio * 0.50)),
      color: '#3B82F6',
      percent: Math.round((needsRatio * 0.50) * 100)
    },
    {
      name: 'Food & Groceries',
      type: 'Needs',
      amount: Math.round(validIncome * (needsRatio * 0.28)),
      color: 'var(--income)',
      percent: Math.round((needsRatio * 0.28) * 100)
    },
    {
      name: 'Utilities & Bills',
      type: 'Needs',
      amount: Math.round(validIncome * (needsRatio * 0.12)),
      color: '#F59E0B',
      percent: Math.round((needsRatio * 0.12) * 100)
    },
    {
      name: 'Transportation',
      type: 'Needs',
      amount: Math.round(validIncome * (needsRatio * 0.10)),
      color: '#6366F1',
      percent: Math.round((needsRatio * 0.10) * 100)
    },
    {
      name: 'Shopping & Lifestyle',
      type: 'Wants',
      amount: Math.round(validIncome * (wantsRatio * 0.50)),
      color: '#EC4899',
      percent: Math.round((wantsRatio * 0.50) * 100)
    },
    {
      name: 'Entertainment & Dining',
      type: 'Wants',
      amount: Math.round(validIncome * (wantsRatio * 0.50)),
      color: '#8B5CF6',
      percent: Math.round((wantsRatio * 0.50) * 100)
    },
    {
      name: 'Emergency Savings & Goals',
      type: 'Savings',
      amount: Math.round(validIncome * (savingsRatio * 0.60)),
      color: 'var(--income)',
      percent: Math.round((savingsRatio * 0.60) * 100)
    },
    {
      name: 'Investments & Growth',
      type: 'Savings',
      amount: Math.round(validIncome * (savingsRatio * 0.40)),
      color: '#DFB053',
      percent: Math.round((savingsRatio * 0.40) * 100)
    }
  ];

  const handleApplyBudgetPlan = () => {
    setIsApplying(true);
    try {
      budgetService.applyRecommendedBudget(currentYearMonth, validIncome);
      transactionService.syncMonthlyIncomeTransaction(currentYearMonth, validIncome);
      
      setShowAppliedToast(true);
      if (onApplySuccess) {
        onApplySuccess(validIncome);
      }

      setTimeout(() => {
        setIsApplying(false);
        setShowAppliedToast(false);
        onClose();
      }, 1200);
    } catch (err) {
      console.error('Error applying budget plan:', err);
      setIsApplying(false);
    }
  };

  const handleChatWithAdvisor = () => {
    onClose();
    navigate('/chatbot');
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(4, 7, 12, 0.82)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        padding: '20px',
        animation: 'fadeIn 0.25s ease-out'
      }}
      onClick={onClose}
    >
      <div
        className="glass glass-card animate-scale-up"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '840px',
          maxHeight: '92vh',
          overflowY: 'auto',
          backgroundColor: 'var(--bg-card-subtle)',
          border: '1px solid rgba(223, 167, 82, 0.4)',
          borderRadius: '24px',
          boxShadow: '0 30px 70px -15px rgba(0, 0, 0, 0.85), 0 0 45px rgba(223, 167, 82, 0.18)',
          padding: '0'
        }}
      >
        {/* MODAL HEADER */}
        <div
          style={{
            padding: '22px 28px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid var(--border-color)',
            background: 'linear-gradient(180deg, rgba(223, 167, 82, 0.1) 0%, transparent 100%)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '14px',
                background: 'rgba(223, 167, 82, 0.15)',
                border: '1px solid rgba(223, 167, 82, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <AiAdvisorLogo size="sm" state="active" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  AI Income Analysis & Smart Budget Planner
                </h2>
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '20px',
                    background: 'rgba(34, 197, 94, 0.15)',
                    border: '1px solid rgba(34, 197, 94, 0.3)',
                    color: 'var(--income)'
                  }}
                >
                  {monthName}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                MR Kanaku AI analyzes your monthly income to architect an optimized budget.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            style={{
              background: 'var(--bg-muted)',
              border: '1px solid var(--border-color)',
              borderRadius: '10px',
              width: '36px',
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-secondary)',
              cursor: 'pointer'
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* MODAL CONTENT */}
        <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: '22px' }}>
          
          {/* INCOME INPUT & MODEL CONTROLS */}
          <div
            style={{
              padding: '20px',
              borderRadius: '18px',
              background: 'var(--bg-muted)',
              border: '1px solid var(--border-color)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '20px',
              alignItems: 'center'
            }}
          >
            {/* Monthly Income input */}
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '8px' }}>
                Monthly Income from Dashboard (₹)
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <span style={{ position: 'absolute', left: '16px', color: 'var(--primary-gold)', fontWeight: 800, fontSize: '1.2rem' }}>₹</span>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={income}
                  onChange={(e) => setIncome(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '12px 16px 12px 36px',
                    borderRadius: '12px',
                    border: '1px solid rgba(223, 167, 82, 0.4)',
                    background: 'rgba(0, 0, 0, 0.4)',
                    color: 'var(--text-primary)',
                    fontSize: '1.25rem',
                    fontWeight: 800,
                    outline: 'none'
                  }}
                />
              </div>
            </div>

            {/* AI Strategy Rule Selector */}
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '8px' }}>
                AI Allocation Strategy
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                {[
                  { id: '50-30-20', label: '50 / 30 / 20', sub: 'Standard' },
                  { id: '40-30-30', label: '40 / 30 / 30', sub: 'High Savings' },
                  { id: '60-20-20', label: '60 / 20 / 20', sub: 'Essentials' }
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setAllocationMode(item.id)}
                    style={{
                      flex: 1,
                      padding: '10px 8px',
                      borderRadius: '10px',
                      border: allocationMode === item.id ? '1px solid var(--primary-gold)' : '1px solid var(--border-color)',
                      background: allocationMode === item.id ? 'rgba(223, 167, 82, 0.16)' : 'rgba(255, 255, 255, 0.02)',
                      color: allocationMode === item.id ? 'var(--primary-gold)' : 'var(--text-secondary)',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      textAlign: 'center'
                    }}
                  >
                    <div>{item.label}</div>
                    <div style={{ fontSize: '0.68rem', fontWeight: 500, opacity: 0.8 }}>{item.sub}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 3 CORE PILLARS SUMMARY CARDS */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
            {/* Needs Card */}
            <div
              style={{
                padding: '18px 20px',
                borderRadius: '16px',
                background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.12), rgba(59, 130, 246, 0.03))',
                border: '1px solid rgba(59, 130, 246, 0.3)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#93C5FD' }}>NEEDS ({Math.round(needsRatio * 100)}%)</span>
                <span style={{ fontSize: '0.72rem', background: 'rgba(59, 130, 246, 0.2)', color: '#BFDBFE', padding: '2px 6px', borderRadius: '6px' }}>Essentials</span>
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '4px' }}>
                ₹{needsAmount.toLocaleString('en-IN')}
              </div>
              <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                Housing, groceries, utilities & bills
              </p>
            </div>

            {/* Wants Card */}
            <div
              style={{
                padding: '18px 20px',
                borderRadius: '16px',
                background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.12), rgba(236, 72, 153, 0.03))',
                border: '1px solid rgba(236, 72, 153, 0.3)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#F472B6' }}>WANTS ({Math.round(wantsRatio * 100)}%)</span>
                <span style={{ fontSize: '0.72rem', background: 'rgba(236, 72, 153, 0.2)', color: '#FBCFE8', padding: '2px 6px', borderRadius: '6px' }}>Lifestyle</span>
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '4px' }}>
                ₹{wantsAmount.toLocaleString('en-IN')}
              </div>
              <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                Dining, shopping, entertainment & hobbies
              </p>
            </div>

            {/* Savings & Investments Card */}
            <div
              style={{
                padding: '18px 20px',
                borderRadius: '16px',
                background: 'linear-gradient(135deg, rgba(34, 197, 94, 0.12), rgba(34, 197, 94, 0.03))',
                border: '1px solid rgba(34, 197, 94, 0.3)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--income)' }}>SAVINGS ({Math.round(savingsRatio * 100)}%)</span>
                <span style={{ fontSize: '0.72rem', background: 'rgba(34, 197, 94, 0.2)', color: '#BBF7D0', padding: '2px 6px', borderRadius: '6px' }}>Wealth</span>
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '4px' }}>
                ₹{savingsAmount.toLocaleString('en-IN')}
              </div>
              <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                Emergency fund, goals, SIP & stocks
              </p>
            </div>
          </div>

          {/* AI CATEGORY LEVEL BUDGET ALLOCATION */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                AI Recommended Category Budgets
              </h3>
              <span style={{ fontSize: '0.78rem', color: 'var(--primary-gold)' }}>
                {label}
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
              {categoryAllocations.map((cat, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '12px',
                    background: 'var(--bg-muted)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: cat.color }} />
                    <div>
                      <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>{cat.name}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{cat.type} • {cat.percent}%</div>
                    </div>
                  </div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    ₹{cat.amount.toLocaleString('en-IN')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* MODAL FOOTER ACTIONS */}
        <div
          style={{
            padding: '20px 28px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid var(--border-color)',
            background: 'var(--bg-card-subtle)',
            flexWrap: 'wrap',
            gap: '12px'
          }}
        >
          <button
            onClick={handleChatWithAdvisor}
            style={{
              padding: '10px 18px',
              borderRadius: '12px',
              background: 'var(--bg-muted)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-primary)',
              fontWeight: 600,
              fontSize: '0.88rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <AiAdvisorLogo size="xs" glow={false} />
            <span>Discuss in AI Advisor Chat</span>
          </button>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={onClose}
              style={{
                padding: '10px 18px',
                borderRadius: '12px',
                background: 'transparent',
                border: '1px solid var(--border-color)',
                color: 'var(--text-secondary)',
                fontWeight: 600,
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>

            <button
              onClick={handleApplyBudgetPlan}
              disabled={isApplying || validIncome <= 0}
              style={{
                padding: '10px 24px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, var(--primary-gold), #D49D4F)',
                color: 'var(--gold-btn-text)',
                border: 'none',
                fontWeight: 700,
                fontSize: '0.92rem',
                cursor: isApplying ? 'wait' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 18px rgba(223, 167, 82, 0.35)'
              }}
            >
              {isApplying ? (
                <span>Applying Plan...</span>
              ) : (
                <>
                  <CheckCircle2 size={16} strokeWidth={2.5} />
                  <span>Apply AI Budget Plan</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
