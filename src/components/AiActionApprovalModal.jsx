import React, { useEffect, useState } from 'react';
import { ShieldAlert, Check, X, ArrowRight } from 'lucide-react';

function formatValueSummary(obj) {
  if (!obj || typeof obj !== 'object') return [];
  const entries = [];
  if (obj.yearMonth) entries.push({ label: 'Month', value: obj.yearMonth });
  if (typeof obj.monthlyIncome === 'number') {
    entries.push({ label: 'Monthly Income', value: `₹${obj.monthlyIncome.toLocaleString('en-IN')}` });
  }
  if (obj.type) entries.push({ label: 'Type', value: obj.type === 'income' ? 'Income' : 'Expense' });
  if (typeof obj.amount === 'number') {
    entries.push({ label: 'Amount', value: `₹${obj.amount.toLocaleString('en-IN')}` });
  }
  if (obj.category) entries.push({ label: 'Category', value: obj.category });
  if (obj.description) entries.push({ label: 'Description', value: obj.description });
  if (obj.date) entries.push({ label: 'Date', value: obj.date });
  if (obj.name) entries.push({ label: 'Goal', value: obj.name });
  if (typeof obj.targetAmount === 'number') {
    entries.push({ label: 'Target Amount', value: `₹${obj.targetAmount.toLocaleString('en-IN')}` });
  }
  if (typeof obj.currentAmount === 'number') {
    entries.push({ label: 'Saved Amount', value: `₹${obj.currentAmount.toLocaleString('en-IN')}` });
  }
  if (obj.targetDate) entries.push({ label: 'Target Date', value: obj.targetDate });
  if (Array.isArray(obj.categories)) {
    entries.push({
      label: 'Allocations',
      value: obj.categories
        .slice(0, 6)
        .map((c) => `${c.name}: ₹${Number(c.budget || 0).toLocaleString('en-IN')}`)
        .join(' · ')
    });
  }
  return entries;
}

export default function AiActionApprovalModal({ action, onApprove, onReject, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!action) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e) => {
      if (e.key === 'Escape' && !busy) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [action, busy, onClose]);

  if (!action) return null;

  const currentRows = formatValueSummary(action.currentValues);
  const proposedRows = formatValueSummary(action.proposedValues);

  const handleApprove = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await onApprove(action.actionId);
    } catch (err) {
      setError(err?.message || 'Failed to execute approved AI action.');
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await onReject(action.actionId);
    } catch (err) {
      setError(err?.message || 'Failed to reject AI action.');
      setBusy(false);
    }
  };

  return (
    <div
      className="security-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-approval-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose?.();
      }}
    >
      <div className="security-modal-card" style={{ maxWidth: '580px' }}>
        <div className="security-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="security-icon-badge security-badge-warning">
              <ShieldAlert size={18} />
            </div>
            <div>
              <h3 id="ai-approval-title" style={{ margin: 0, fontSize: '1.08rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                AI Action Approval
              </h3>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Explicit confirmation required before changing your records
              </span>
            </div>
          </div>
          <button
            type="button"
            className="security-modal-close"
            onClick={onClose}
            disabled={busy}
            aria-label="Close approval modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="security-modal-body">
          <div style={{ marginBottom: '14px' }}>
            <div style={{ fontSize: '0.94rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
              {action.title}
            </div>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {action.description}
            </p>
          </div>

          <div className="ai-approval-diff-grid">
            <div className="ai-approval-diff-box">
              <div className="ai-approval-diff-label">Current Values</div>
              {currentRows.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  New record (no existing values)
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {currentRows.map((row) => (
                    <div key={`cur-${row.label}`} className="ai-approval-kv">
                      <span>{row.label}</span>
                      <strong>{row.value}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="ai-approval-diff-arrow" aria-hidden="true">
              <ArrowRight size={16} />
            </div>

            <div className="ai-approval-diff-box is-proposed">
              <div className="ai-approval-diff-label">Proposed Values</div>
              {proposedRows.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Record will be deleted
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {proposedRows.map((row) => (
                    <div key={`prop-${row.label}`} className="ai-approval-kv">
                      <span>{row.label}</span>
                      <strong>{row.value}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {action.explanation && (
            <div className="security-info-callout" style={{ marginTop: '14px' }}>
              <strong style={{ display: 'block', fontSize: '0.78rem', marginBottom: '2px', color: 'var(--gold-text)' }}>
                Expected Impact
              </strong>
              <span>{action.explanation}</span>
            </div>
          )}

          {error && (
            <div className="security-inline-error" style={{ marginTop: '12px' }}>
              {error}
            </div>
          )}
        </div>

        <div className="security-modal-footer">
          <button
            type="button"
            className="security-btn-secondary"
            onClick={handleReject}
            disabled={busy}
          >
            Reject
          </button>
          <button
            type="button"
            className="security-btn-primary"
            onClick={handleApprove}
            disabled={busy}
          >
            <Check size={15} />
            <span>{busy ? 'Processing...' : 'Approve'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
