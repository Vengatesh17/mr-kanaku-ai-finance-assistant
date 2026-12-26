import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Sparkles,
  X,
  Zap
} from 'lucide-react';
import { budgetService } from '../services/budgetService';
import { transactionService } from '../services/transactionService';
import { formatCurrency } from '../utils/formatters';

function buildRecommendedCategories(income) {
  const inc = Math.max(0, Number(income) || 0);
  return [
    { name: 'Food & Dining', group: 'Needs', amount: Math.round(inc * 0.2), pct: 20, color: '#3B82F6' },
    { name: 'Rent & Housing', group: 'Needs', amount: Math.round(inc * 0.15), pct: 15, color: '#3B82F6' },
    { name: 'Transport', group: 'Needs', amount: Math.round(inc * 0.1), pct: 10, color: '#3B82F6' },
    { name: 'Utilities', group: 'Needs', amount: Math.round(inc * 0.08), pct: 8, color: '#3B82F6' },
    { name: 'Shopping', group: 'Wants', amount: Math.round(inc * 0.1), pct: 10, color: '#A855F7' },
    { name: 'Health', group: 'Needs', amount: Math.round(inc * 0.07), pct: 7, color: '#3B82F6' },
    { name: 'Entertainment', group: 'Wants', amount: Math.round(inc * 0.07), pct: 7, color: '#A855F7' },
    { name: 'Other', group: 'Wants', amount: Math.round(inc * 0.06), pct: 6, color: '#A855F7' }
  ];
}

export default function AiIncomeBudgetModal({
  isOpen,
  onClose,
  yearMonth,
  monthLabel,
  recordedIncome = 0,
  hasRecordedIncome = false,
  initialIncome = 0,
  onApplySuccess,
  triggerRef
}) {
  const navigate = useNavigate();
  const modalRef = useRef(null);
  const closeBtnRef = useRef(null);
  const isSubmittingRef = useRef(false);

  const now = new Date();
  const targetYm = yearMonth || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const displayMonth = monthLabel || now.toLocaleString('en-IN', { month: 'long', year: 'numeric' });

  // Derive income strictly from actual recorded income (or provided fallback if explicitly > 0)
  const effectiveIncome = useMemo(() => {
    if (hasRecordedIncome && recordedIncome > 0) return Number(recordedIncome) || 0;
    if (Number(initialIncome) > 0) return Number(initialIncome) || 0;
    return 0;
  }, [hasRecordedIncome, recordedIncome, initialIncome]);

  const [step, setStep] = useState('overview'); // 'overview' | 'review'
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [hasExistingBudget, setHasExistingBudget] = useState(false);
  const [reviewedPlan, setReviewedPlan] = useState(null);

  // Reset modal state each time it opens
  useEffect(() => {
    if (!isOpen) return;
    setStep('overview');
    setAnalyzing(false);
    setSaving(false);
    setError('');
    setReviewedPlan(null);
    isSubmittingRef.current = false;

    try {
      const allBudgets = budgetService.getAllBudgets();
      setHasExistingBudget(Boolean(allBudgets && allBudgets[targetYm] && allBudgets[targetYm].categories?.length > 0));
    } catch {
      setHasExistingBudget(false);
    }
  }, [isOpen, targetYm]);

  // Body scroll lock, Escape close, focus trap, and focus restoration
  useEffect(() => {
    if (!isOpen) return undefined;

    const previouslyFocused = triggerRef?.current || document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Move focus into the modal
    const focusTimer = setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 10);

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!saving) onClose();
        return;
      }

      if (event.key === 'Tab' && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    };
  }, [isOpen, onClose, saving, triggerRef]);

  if (!isOpen) return null;

  const needsAmount = Math.round(effectiveIncome * 0.5);
  const wantsAmount = Math.round(effectiveIncome * 0.3);
  const savingsAmount = Math.round(effectiveIncome * 0.2);

  const handleAnalyse = async () => {
    if (analyzing || saving) return;
    setError('');

    if (effectiveIncome <= 0) {
      setError('No monthly income recorded for this month. Add an income transaction first to generate a budget plan.');
      return;
    }

    setAnalyzing(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 350));
      const categories = buildRecommendedCategories(effectiveIncome);
      setReviewedPlan({
        income: effectiveIncome,
        needs: needsAmount,
        wants: wantsAmount,
        savings: savingsAmount,
        categories
      });
      setStep('review');
    } catch (err) {
      setError(err?.message || 'Unable to analyze monthly income right now. Please try again.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleConfirmSave = () => {
    if (isSubmittingRef.current || saving || !reviewedPlan) return;
    isSubmittingRef.current = true;
    setSaving(true);
    setError('');

    try {
      budgetService.applyRecommendedBudget(targetYm, reviewedPlan.income);
      if (hasRecordedIncome && recordedIncome > 0) {
        transactionService.syncMonthlyIncomeTransaction(targetYm, reviewedPlan.income);
      }
      if (onApplySuccess) {
        onApplySuccess(reviewedPlan.income);
      }
      onClose();
    } catch (err) {
      setError(err?.message || 'Failed to save the recommended budget. Please try again.');
      isSubmittingRef.current = false;
      setSaving(false);
    }
  };

  const handleAskAdvisor = () => {
    onClose();
    navigate('/chatbot');
  };

  return (
    <div
      className="advisor-modal-overlay"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="advisor-modal-title"
        className="advisor-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header (No AI Logo) */}
        <div
          style={{
            padding: '20px 24px',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '12px',
            borderBottom: '1px solid var(--border-color)'
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h2
              id="advisor-modal-title"
              style={{ margin: 0, fontSize: '1.22rem', fontWeight: 700, color: 'var(--text-primary)' }}
            >
              Monthly Income Advisor
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              {displayMonth} • 50 / 30 / 20 recommended budget plan
            </p>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close Monthly Income Advisor"
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '9px',
              background: 'var(--bg-muted)',
              border: '1px solid var(--border-color)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-secondary)',
              cursor: saving ? 'not-allowed' : 'pointer',
              flexShrink: 0
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Actual Monthly Income Summary */}
          <div
            style={{
              padding: '16px 18px',
              borderRadius: '12px',
              background: 'var(--bg-card-subtle)',
              border: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px'
            }}
          >
            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                {hasRecordedIncome && recordedIncome > 0
                  ? 'Actual Recorded Monthly Income'
                  : 'Monthly Income'}
              </div>
              <div
                className="font-numeric"
                style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '2px' }}
              >
                {formatCurrency(effectiveIncome)}
              </div>
            </div>
            <span className="advisor-status-pill">
              {hasRecordedIncome && recordedIncome > 0 ? 'Recorded Income' : 'No Income Recorded'}
            </span>
          </div>

          {/* Unavailable Income Notice */}
          {effectiveIncome <= 0 && (
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '10px',
                background: 'var(--warning-soft)',
                border: '1px solid var(--warning-border)',
                color: 'var(--warning)',
                fontSize: '0.84rem',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '9px'
              }}
            >
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>
                No income transaction is recorded for {displayMonth}. Add your monthly income in Transactions or Dashboard to calculate tailored 50/30/20 allocations.
              </span>
            </div>
          )}

          {/* Error State */}
          {error && (
            <div
              style={{
                padding: '11px 14px',
                borderRadius: '10px',
                background: 'var(--error-soft)',
                border: '1px solid var(--error-border)',
                color: 'var(--error)',
                fontSize: '0.84rem',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '9px'
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{error}</span>
            </div>
          )}

          {/* Recommended 50 / 30 / 20 Pillars (Blue / Purple / Gold) */}
          <div className="advisor-modal-pillars">
            <div className="advisor-pillar-needs" style={{ padding: '14px', borderRadius: '12px' }}>
              <div style={{ fontSize: '0.74rem', fontWeight: 700, letterSpacing: '0.03em' }}>
                NEEDS (50%)
              </div>
              <div className="font-numeric" style={{ fontSize: '1.22rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '4px' }}>
                {formatCurrency(needsAmount, 0)}
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
                Rent, food, bills &amp; health
              </div>
            </div>

            <div className="advisor-pillar-wants" style={{ padding: '14px', borderRadius: '12px' }}>
              <div style={{ fontSize: '0.74rem', fontWeight: 700, letterSpacing: '0.03em' }}>
                WANTS (30%)
              </div>
              <div className="font-numeric" style={{ fontSize: '1.22rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '4px' }}>
                {formatCurrency(wantsAmount, 0)}
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
                Shopping &amp; entertainment
              </div>
            </div>

            <div className="advisor-pillar-savings" style={{ padding: '14px', borderRadius: '12px' }}>
              <div style={{ fontSize: '0.74rem', fontWeight: 700, letterSpacing: '0.03em' }}>
                SAVINGS (20%)
              </div>
              <div className="font-numeric" style={{ fontSize: '1.22rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '4px' }}>
                {formatCurrency(savingsAmount, 0)}
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
                Goals &amp; investments
              </div>
            </div>
          </div>

          {/* Analyzing State */}
          {analyzing && (
            <div
              style={{
                padding: '18px',
                borderRadius: '12px',
                background: 'var(--bg-card-subtle)',
                border: '1px solid var(--border-color)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                color: 'var(--text-secondary)',
                fontSize: '0.88rem'
              }}
            >
              <Loader2 size={18} className="reports-spin" color="var(--gold-text)" />
              <span>Analyzing your monthly income and preparing category allocations...</span>
            </div>
          )}

          {/* Review & Confirm Step */}
          {step === 'review' && reviewedPlan && !analyzing && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Review Recommended Budget
                </h3>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                  {displayMonth}
                </span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '8px'
                }}
              >
                {reviewedPlan.categories.map((cat) => (
                  <div
                    key={cat.name}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'var(--bg-card-subtle)',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <span
                        style={{
                          width: '8px',
                          height: '8px',
                          borderRadius: '50%',
                          backgroundColor: cat.color,
                          flexShrink: 0
                        }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.83rem', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {cat.name}
                        </div>
                        <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                          {cat.group} • {cat.pct}%
                        </div>
                      </div>
                    </div>
                    <strong className="font-numeric" style={{ fontSize: '0.86rem', color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                      {formatCurrency(cat.amount, 0)}
                    </strong>
                  </div>
                ))}
              </div>

              {hasExistingBudget && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'var(--warning-soft)',
                    border: '1px solid var(--warning-border)',
                    color: 'var(--warning)',
                    fontSize: '0.81rem',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '8px'
                  }}
                >
                  <AlertCircle size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>
                    An existing budget exists for {displayMonth}. Confirming will replace your current category allocations for this month.
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div
          style={{
            padding: '16px 24px 20px',
            borderTop: '1px solid var(--border-color)',
            background: 'var(--bg-card-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
            borderRadius: '0 0 18px 18px'
          }}
        >
          <button
            type="button"
            onClick={handleAskAdvisor}
            disabled={saving}
            className="advisor-btn-secondary"
          >
            <Sparkles size={14} color="var(--gold-text)" />
            <span>Ask AI Advisor</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={step === 'review' ? () => setStep('overview') : onClose}
              disabled={saving}
              className="btn btn-secondary"
              style={{ padding: '9px 16px', fontSize: '0.85rem' }}
            >
              {step === 'review' ? 'Back' : 'Cancel'}
            </button>

            {step === 'overview' ? (
              <button
                type="button"
                onClick={handleAnalyse}
                disabled={analyzing || saving || effectiveIncome <= 0}
                className="advisor-btn-primary"
                style={{ opacity: (analyzing || effectiveIncome <= 0) ? 0.55 : 1 }}
              >
                {analyzing ? (
                  <>
                    <Loader2 size={14} className="reports-spin" />
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <>
                    <Zap size={14} fill="currentColor" />
                    <span>Analyse &amp; Plan Budget</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConfirmSave}
                disabled={saving}
                className="advisor-btn-primary"
                style={{ opacity: saving ? 0.65 : 1 }}
              >
                {saving ? (
                  <>
                    <Loader2 size={14} className="reports-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={15} />
                    <span>{hasExistingBudget ? 'Replace Existing Budget' : 'Confirm & Save Budget'}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
