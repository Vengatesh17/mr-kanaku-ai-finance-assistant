import React, { useState, useEffect } from 'react';
import ModalPortal from './ModalPortal';
import { X, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../services/transactionService';

export default function AddTransactionModal({ 
  isOpen, 
  onClose, 
  onTransactionAdded,
  onTransactionUpdated,
  transactionToEdit = null
}) {
  const getTodayDate = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const isEditMode = Boolean(transactionToEdit);

  const [type, setType] = useState('expense'); // 'income' | 'expense'
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(getTodayDate());
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (transactionToEdit) {
        setType(transactionToEdit.type || 'expense');
        setAmount(String(transactionToEdit.amount || ''));
        setCategory(transactionToEdit.category || (transactionToEdit.type === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]));
        setDescription(transactionToEdit.description || '');
        setDate(transactionToEdit.date || getTodayDate());
      } else {
        setType('expense');
        setAmount('');
        setCategory(EXPENSE_CATEGORIES[0]);
        setDescription('');
        setDate(getTodayDate());
      }
      setErrors({});
      setSubmitting(false);
    }
  }, [isOpen, transactionToEdit]);

  // Update default category when type changes in add mode
  const handleTypeChange = (newType) => {
    setType(newType);
    const validCategories = newType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!validCategories.includes(category)) {
      setCategory(validCategories[0]);
    }
    if (errors.category) {
      setErrors(prev => ({ ...prev, category: null }));
    }
  };

  const validate = () => {
    const errs = {};
    const parsedAmount = parseFloat(amount);
    
    if (!amount || isNaN(parsedAmount) || parsedAmount <= 0) {
      errs.amount = 'Please enter a valid amount greater than 0';
    }

    if (!category || category.trim() === '') {
      errs.category = 'Please select a category';
    }

    if (!description || description.trim() === '') {
      errs.description = 'Please enter a description';
    }

    if (!date) {
      errs.date = 'Please select a valid date';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate() || submitting) return;

    setSubmitting(true);

    const txData = {
      type,
      amount: parseFloat(amount),
      category: category.trim(),
      description: description.trim(),
      date
    };

    try {
      if (isEditMode && transactionToEdit) {
        if (onTransactionUpdated) {
          onTransactionUpdated(transactionToEdit.id, txData);
        } else if (onTransactionAdded) {
          onTransactionAdded({ ...txData, id: transactionToEdit.id });
        }
      } else {
        if (onTransactionAdded) {
          onTransactionAdded(txData);
        }
      }
      onClose();
    } catch (err) {
      console.error('Failed to submit transaction:', err);
      setErrors(prev => ({ ...prev, submit: 'Failed to save transaction. Please try again.' }));
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const currentCategories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <ModalPortal>
    <div className="modal-overlay animate-fade-in" onClick={onClose}>
      <div 
        className="modal-content glass" 
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '480px',
          padding: '32px',
          position: 'relative',
          border: '1px solid rgba(212, 157, 79, 0.3)',
          boxShadow: 'var(--shadow-card)'
        }}
      >
        <button 
          onClick={onClose} 
          style={{
            position: 'absolute',
            top: '20px',
            right: '20px',
            background: 'transparent',
            border: 'none',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
            padding: '4px'
          }}
          aria-label="Close modal"
        >
          <X size={20} />
        </button>

        <h3 style={{ margin: 0, fontSize: '1.4rem', marginBottom: '8px' }}>
          {isEditMode ? 'Edit Transaction' : 'Add Transaction'}
        </h3>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '24px' }}>
          {isEditMode 
            ? 'Modify transaction details to update your records and calculations.' 
            : 'Record a new income or expense to update your financial dashboard.'}
        </p>

        {errors.submit && (
          <div style={{
            padding: '10px 14px',
            borderRadius: '8px',
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: 'var(--danger)',
            fontSize: '0.875rem',
            marginBottom: '16px'
          }}>
            {errors.submit}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          {/* Transaction Type Toggle */}
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
              Transaction Type
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <button
                type="button"
                onClick={() => handleTypeChange('income')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  padding: '12px',
                  borderRadius: '8px',
                  border: type === 'income' ? '2px solid var(--success)' : '1px solid var(--surface-border)',
                  background: type === 'income' ? 'rgba(34, 197, 94, 0.15)' : 'rgba(15, 23, 42, 0.6)',
                  color: type === 'income' ? 'var(--success)' : 'var(--text-secondary)',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
              >
                <ArrowDownLeft size={18} />
                Income
              </button>

              <button
                type="button"
                onClick={() => handleTypeChange('expense')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  padding: '12px',
                  borderRadius: '8px',
                  border: type === 'expense' ? '2px solid var(--primary)' : '1px solid var(--surface-border)',
                  background: type === 'expense' ? 'rgba(212, 157, 79, 0.15)' : 'rgba(15, 23, 42, 0.6)',
                  color: type === 'expense' ? 'var(--primary)' : 'var(--text-secondary)',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
              >
                <ArrowUpRight size={18} />
                Expense
              </button>
            </div>
          </div>

          {/* Amount Input */}
          <div className="input-group" style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
              Amount (₹) *
            </label>
            <div style={{ position: 'relative' }}>
              <span style={{
                position: 'absolute',
                left: '16px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--primary)',
                fontWeight: 'bold',
                fontSize: '1.1rem'
              }}>
                ₹
              </span>
              <input
                type="number"
                step="any"
                min="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (errors.amount) setErrors(prev => ({ ...prev, amount: null }));
                }}
                style={{
                  paddingLeft: '38px',
                  borderColor: errors.amount ? 'var(--danger)' : undefined
                }}
              />
            </div>
            {errors.amount && (
              <span style={{ color: 'var(--danger)', fontSize: '0.8rem', marginTop: '4px', display: 'block' }}>
                {errors.amount}
              </span>
            )}
          </div>

          {/* Category Select */}
          <div className="input-group" style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
              Category *
            </label>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                if (errors.category) setErrors(prev => ({ ...prev, category: null }));
              }}
              style={{
                borderColor: errors.category ? 'var(--danger)' : undefined,
                cursor: 'pointer'
              }}
            >
              {currentCategories.map((cat) => (
                <option key={cat} value={cat} style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)' }}>
                  {cat}
                </option>
              ))}
            </select>
            {errors.category && (
              <span style={{ color: 'var(--danger)', fontSize: '0.8rem', marginTop: '4px', display: 'block' }}>
                {errors.category}
              </span>
            )}
          </div>

          {/* Description Input */}
          <div className="input-group" style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
              Description *
            </label>
            <input
              type="text"
              placeholder={type === 'income' ? 'e.g., September Salary' : 'e.g., Monthly Groceries'}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description) setErrors(prev => ({ ...prev, description: null }));
              }}
              style={{
                borderColor: errors.description ? 'var(--danger)' : undefined
              }}
            />
            {errors.description && (
              <span style={{ color: 'var(--danger)', fontSize: '0.8rem', marginTop: '4px', display: 'block' }}>
                {errors.description}
              </span>
            )}
          </div>

          {/* Date Picker */}
          <div className="input-group" style={{ marginBottom: '28px' }}>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
              Transaction Date *
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (errors.date) setErrors(prev => ({ ...prev, date: null }));
              }}
              style={{
                borderColor: errors.date ? 'var(--danger)' : undefined,
                colorScheme: 'dark'
              }}
            />
            {errors.date && (
              <span style={{ color: 'var(--danger)', fontSize: '0.8rem', marginTop: '4px', display: 'block' }}>
                {errors.date}
              </span>
            )}
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
              style={{ padding: '10px 20px' }}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ padding: '10px 24px' }}
              disabled={submitting}
            >
              {submitting ? 'Saving...' : (isEditMode ? 'Update Transaction' : 'Add Transaction')}
            </button>
          </div>
        </form>
      </div>
    </div>
    </ModalPortal>
  );
}

