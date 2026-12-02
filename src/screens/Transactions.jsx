import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, 
  Search, 
  Filter, 
  Pencil, 
  Trash2, 
  Wallet, 
  Home, 
  ShoppingCart, 
  Zap, 
  Gift, 
  Car, 
  Film, 
  HeartPulse, 
  GraduationCap, 
  Briefcase, 
  CircleDollarSign, 
  Layers, 
  RotateCcw,
  X,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownLeft,
  Receipt,
  Calendar
} from 'lucide-react';
import { 
  transactionService, 
  ALL_CATEGORIES
} from '../services/transactionService';
import AddTransactionModal from '../components/AddTransactionModal';

function DynamicAmount({ amount, color = 'var(--success)', maxFontSize = 1.65, minFontSize = 0.75 }) {
  const containerRef = React.useRef(null);
  const textRef = React.useRef(null);
  const [fontSize, setFontSize] = React.useState(`${maxFontSize}rem`);

  const formatVal = (val) => {
    const num = parseFloat(val) || 0;
    const absVal = Math.abs(num);
    const formatted = absVal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return num < 0 ? `-₹${formatted}` : `₹${formatted}`;
  };

  const formattedAmount = formatVal(amount);

  React.useLayoutEffect(() => {
    const adjustFontSize = () => {
      if (!containerRef.current || !textRef.current) return;
      const containerWidth = containerRef.current.clientWidth;
      if (containerWidth <= 0) return;

      // Base size estimate from formatted string length
      let currentSizePx = maxFontSize * 16;
      if (formattedAmount.length > 20) {
        currentSizePx = Math.min(currentSizePx, 14);
      } else if (formattedAmount.length > 16) {
        currentSizePx = Math.min(currentSizePx, 17);
      } else if (formattedAmount.length > 12) {
        currentSizePx = Math.min(currentSizePx, 21);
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

    let resizeObserver;
    if (typeof window !== 'undefined' && window.ResizeObserver && containerRef.current) {
      resizeObserver = new ResizeObserver(() => adjustFontSize());
      resizeObserver.observe(containerRef.current);
    }
    window.addEventListener('resize', adjustFontSize);

    return () => {
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener('resize', adjustFontSize);
    };
  }, [formattedAmount, maxFontSize, minFontSize]);

  return (
    <div 
      ref={containerRef} 
      style={{ 
        width: '100%', 
        minWidth: 0, 
        overflow: 'hidden', 
        margin: '4px 0',
        display: 'flex',
        alignItems: 'center'
      }}
    >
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
          fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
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

export default function Transactions() {
  const [transactions, setTransactions] = useState([]);
  
  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [transactionToEdit, setTransactionToEdit] = useState(null);
  const [deleteConfirmTx, setDeleteConfirmTx] = useState(null);
  
  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'income' | 'expense'
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'this_month' | 'last_month' | 'custom'
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('date_desc'); // 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'

  const loadTransactions = () => {
    try {
      const data = transactionService.getTransactions();
      setTransactions(data);
    } catch (err) {
      console.error('Failed to load transactions:', err);
    }
  };

  useEffect(() => {
    loadTransactions();
    const unsubscribe = transactionService.subscribe(() => {
      loadTransactions();
    });
    return () => unsubscribe();
  }, []);

  const handleAddTransaction = (newTx) => {
    transactionService.addTransaction(newTx);
  };

  const handleUpdateTransaction = (id, updatedTx) => {
    transactionService.updateTransaction(id, updatedTx);
    setTransactionToEdit(null);
  };

  const confirmDelete = () => {
    if (deleteConfirmTx) {
      transactionService.deleteTransaction(deleteConfirmTx.id);
      setDeleteConfirmTx(null);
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
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthIdx = parseInt(parts[1], 10) - 1;
      const monthName = months[monthIdx] || parts[1];
      return `${parts[2]} ${monthName} ${parts[0]}`;
    }
    return dateString;
  };

  const getCategoryIcon = (category, type) => {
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

  // Helper for date filtering
  const isDateInThisMonth = (dateString) => {
    if (!dateString) return false;
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth() + 1;
    const parts = dateString.split('-');
    if (parts.length >= 2) {
      return parseInt(parts[0], 10) === currentYear && parseInt(parts[1], 10) === currentMonth;
    }
    return false;
  };

  const isDateInLastMonth = (dateString) => {
    if (!dateString) return false;
    const today = new Date();
    let targetYear = today.getFullYear();
    let targetMonth = today.getMonth(); // 0 for Jan -> last month is Dec of prev year
    if (targetMonth === 0) {
      targetMonth = 12;
      targetYear -= 1;
    }
    const parts = dateString.split('-');
    if (parts.length >= 2) {
      return parseInt(parts[0], 10) === targetYear && parseInt(parts[1], 10) === targetMonth;
    }
    return false;
  };

  // Filter and sort transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      // 1. Search Query (description or category)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const descMatch = (tx.description || '').toLowerCase().includes(q);
        const catMatch = (tx.category || '').toLowerCase().includes(q);
        if (!descMatch && !catMatch) return false;
      }

      // 2. Type Filter
      if (typeFilter !== 'all') {
        if (tx.type !== typeFilter) return false;
      }

      // 3. Category Filter
      if (categoryFilter !== 'all') {
        if (tx.category !== categoryFilter) return false;
      }

      // 4. Date Filter
      if (dateFilter === 'this_month') {
        if (!isDateInThisMonth(tx.date)) return false;
      } else if (dateFilter === 'last_month') {
        if (!isDateInLastMonth(tx.date)) return false;
      } else if (dateFilter === 'custom') {
        if (startDate && tx.date < startDate) return false;
        if (endDate && tx.date > endDate) return false;
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'date_desc') {
        return (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || '');
      }
      if (sortBy === 'date_asc') {
        return (a.date || '').localeCompare(b.date || '') || (a.createdAt || '').localeCompare(b.createdAt || '');
      }
      if (sortBy === 'amount_desc') {
        return (b.amount || 0) - (a.amount || 0);
      }
      if (sortBy === 'amount_asc') {
        return (a.amount || 0) - (b.amount || 0);
      }
      return 0;
    });
  }, [transactions, searchQuery, typeFilter, categoryFilter, dateFilter, startDate, endDate, sortBy]);

  // Financial calculations for currently filtered list
  const metrics = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    filteredTransactions.forEach(t => {
      const amt = parseFloat(t.amount) || 0;
      if (t.type === 'income') {
        totalIncome += amt;
      } else {
        totalExpense += amt;
      }
    });
    return {
      totalCount: filteredTransactions.length,
      totalIncome,
      totalExpense,
      netBalance: totalIncome - totalExpense
    };
  }, [filteredTransactions]);

  const hasActiveFilters = searchQuery !== '' || typeFilter !== 'all' || categoryFilter !== 'all' || dateFilter !== 'all' || startDate !== '' || endDate !== '';

  const handleResetFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setDateFilter('all');
    setStartDate('');
    setEndDate('');
    setSortBy('date_desc');
  };

  return (
    <div className="container page-container animate-fade-in" style={{ paddingBottom: '60px' }}>
      {/* Top Header */}
      <div className="flex justify-between items-center mb-6" style={{ flexWrap: 'wrap', gap: '16px' }}>
        <div style={{ minWidth: 0 }}>
          <h2 style={{ fontSize: 'clamp(1.5rem, 2.5vw, 2rem)', margin: 0, marginBottom: '4px' }}>Transactions</h2>
          <p style={{ margin: 0, fontSize: '0.95rem' }}>View, track, and manage all your financial records in one place.</p>
        </div>
        <button 
          onClick={() => {
            setTransactionToEdit(null);
            setIsModalOpen(true);
          }}
          className="btn btn-primary"
          style={{ padding: '10px 22px', fontSize: '0.95rem', flexShrink: 0 }}
        >
          <Plus size={18} /> Add Transaction
        </button>
      </div>

      {/* Metrics Summary Bar */}
      <div className="grid summary-cards-grid" style={{ marginBottom: '24px' }}>
        {/* Total Records */}
        <div className="glass glass-card flex flex-col justify-between" style={{ padding: '18px 22px', minHeight: '110px' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Filtered Transactions</span>
          <div style={{ fontSize: '1.65rem', fontWeight: 700, color: 'var(--text-primary)', margin: '4px 0' }}>
            {metrics.totalCount} <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>records</span>
          </div>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Matching current view</span>
        </div>

        {/* Total Inflow */}
        <div className="glass glass-card flex flex-col justify-between" style={{ padding: '18px 22px', minHeight: '110px' }}>
          <div className="flex justify-between items-center">
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Total Inflow</span>
            <div style={{ background: 'rgba(34, 197, 94, 0.12)', border: '1px solid rgba(34, 197, 94, 0.3)', padding: '4px', borderRadius: '6px' }}>
              <ArrowDownLeft size={15} color="var(--success)" />
            </div>
          </div>
          <DynamicAmount amount={metrics.totalIncome} color="var(--success)" />
          <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Recorded income sum</span>
        </div>

        {/* Total Outflow */}
        <div className="glass glass-card flex flex-col justify-between" style={{ padding: '18px 22px', minHeight: '110px' }}>
          <div className="flex justify-between items-center">
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Total Outflow</span>
            <div style={{ background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '4px', borderRadius: '6px' }}>
              <ArrowUpRight size={15} color="var(--danger)" />
            </div>
          </div>
          <DynamicAmount amount={metrics.totalExpense} color="var(--danger)" />
          <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Recorded expense sum</span>
        </div>
      </div>

      {/* Search & Filter Controls Toolbar */}
      <div className="glass glass-card" style={{ padding: '20px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          {/* Row 1: Search Bar and Type Filter */}
          <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'center' }}>
            {/* Search Input */}
            <div style={{ 
              position: 'relative', 
              flex: '1 1 280px', 
              minWidth: '240px' 
            }}>
              <Search size={17} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
              <input 
                type="text"
                placeholder="Search transactions by name or category..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  padding: '11px 38px 11px 40px',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid var(--surface-border)',
                  borderRadius: '10px',
                  fontSize: '0.9rem',
                  color: 'var(--text-primary)'
                }}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    padding: '4px'
                  }}
                  title="Clear search"
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {/* Type Toggle Tabs */}
            <div style={{
              display: 'flex',
              background: 'rgba(15, 23, 42, 0.7)',
              border: '1px solid var(--surface-border)',
              borderRadius: '10px',
              padding: '4px',
              flexShrink: 0
            }}>
              <button
                onClick={() => setTypeFilter('all')}
                style={{
                  padding: '8px 18px',
                  borderRadius: '8px',
                  border: 'none',
                  background: typeFilter === 'all' ? 'var(--primary)' : 'transparent',
                  color: typeFilter === 'all' ? '#06080A' : 'var(--text-secondary)',
                  fontWeight: typeFilter === 'all' ? 700 : 500,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                All
              </button>
              <button
                onClick={() => setTypeFilter('income')}
                style={{
                  padding: '8px 18px',
                  borderRadius: '8px',
                  border: 'none',
                  background: typeFilter === 'income' ? 'rgba(34, 197, 94, 0.2)' : 'transparent',
                  color: typeFilter === 'income' ? 'var(--success)' : 'var(--text-secondary)',
                  fontWeight: typeFilter === 'income' ? 700 : 500,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                Income
              </button>
              <button
                onClick={() => setTypeFilter('expense')}
                style={{
                  padding: '8px 18px',
                  borderRadius: '8px',
                  border: 'none',
                  background: typeFilter === 'expense' ? 'rgba(239, 68, 68, 0.2)' : 'transparent',
                  color: typeFilter === 'expense' ? 'var(--danger)' : 'var(--text-secondary)',
                  fontWeight: typeFilter === 'expense' ? 700 : 500,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                Expense
              </button>
            </div>
          </div>

          {/* Row 2: Category, Date Range, and Sorting Selects */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
            
            {/* Category Select */}
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                Category
              </label>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                <option value="all">All Categories</option>
                {ALL_CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            {/* Date Preset Filter */}
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                Date Range
              </label>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                <option value="all">All Dates</option>
                <option value="this_month">This Month</option>
                <option value="last_month">Last Month</option>
                <option value="custom">Custom Date Range</option>
              </select>
            </div>

            {/* Sort Order */}
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                Sort By
              </label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                <option value="date_desc">Newest First</option>
                <option value="date_asc">Oldest First</option>
                <option value="amount_desc">Highest Amount</option>
                <option value="amount_asc">Lowest Amount</option>
              </select>
            </div>

            {/* Reset Filters Action */}
            {hasActiveFilters && (
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button
                  onClick={handleResetFilters}
                  className="btn btn-secondary"
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    fontSize: '0.85rem',
                    color: 'var(--primary)',
                    borderColor: 'rgba(212, 157, 79, 0.3)'
                  }}
                >
                  <RotateCcw size={14} /> Reset Filters
                </button>
              </div>
            )}

          </div>

          {/* Custom Date Range Picker Sub-row */}
          {dateFilter === 'custom' && (
            <div style={{ 
              display: 'flex', 
              gap: '12px', 
              flexWrap: 'wrap', 
              padding: '12px 14px', 
              background: 'rgba(212, 157, 79, 0.05)', 
              border: '1px dashed rgba(212, 157, 79, 0.3)', 
              borderRadius: '10px',
              alignItems: 'center'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 180px' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>From:</span>
                <input 
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  style={{ padding: '8px 12px', fontSize: '0.85rem', colorScheme: 'dark' }}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 180px' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>To:</span>
                <input 
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  style={{ padding: '8px 12px', fontSize: '0.85rem', colorScheme: 'dark' }}
                />
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Main Transactions Content Section */}
      <div className="glass glass-card" style={{ minHeight: '380px', padding: '24px' }}>
        <div className="flex justify-between items-center mb-6" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '1.25rem' }}>Transaction History</h3>
          <span style={{
            fontSize: '0.8rem',
            color: 'var(--primary)',
            background: 'rgba(212, 157, 79, 0.1)',
            border: '1px solid rgba(212, 157, 79, 0.25)',
            padding: '3px 12px',
            borderRadius: '12px',
            fontWeight: 600
          }}>
            Showing {filteredTransactions.length} of {transactions.length}
          </span>
        </div>

        {/* 1. Account completely empty */}
        {transactions.length === 0 ? (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '60px 20px',
            textAlign: 'center',
            border: '1px dashed rgba(255, 255, 255, 0.1)',
            borderRadius: '16px'
          }}>
            <Receipt size={52} style={{ color: 'var(--text-secondary)', opacity: 0.3, marginBottom: '16px' }} />
            <h4 style={{ margin: 0, fontSize: '1.2rem', marginBottom: '8px', color: 'var(--text-primary)' }}>
              No transactions yet
            </h4>
            <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-secondary)', maxWidth: '340px', marginBottom: '20px' }}>
              Add your first transaction to start tracking your income, expenses, and financial balance.
            </p>
            <button 
              onClick={() => {
                setTransactionToEdit(null);
                setIsModalOpen(true);
              }}
              className="btn btn-primary"
              style={{ padding: '10px 24px', fontSize: '0.95rem' }}
            >
              <Plus size={18} /> Add Transaction
            </button>
          </div>
        ) : filteredTransactions.length === 0 ? (
          /* 2. Search / Filters yielded 0 results */
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '50px 20px',
            textAlign: 'center',
            border: '1px dashed rgba(255, 255, 255, 0.1)',
            borderRadius: '16px'
          }}>
            <Filter size={46} style={{ color: 'var(--text-secondary)', opacity: 0.35, marginBottom: '16px' }} />
            <h4 style={{ margin: 0, fontSize: '1.15rem', marginBottom: '6px', color: 'var(--text-primary)' }}>
              No transactions found
            </h4>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)', maxWidth: '340px', marginBottom: '18px' }}>
              No records match your active search and filter criteria. Try resetting or adjusting them.
            </p>
            <button 
              onClick={handleResetFilters}
              className="btn btn-secondary"
              style={{ padding: '8px 20px', fontSize: '0.88rem', color: 'var(--primary)' }}
            >
              <RotateCcw size={15} /> Clear All Filters
            </button>
          </div>
        ) : (
          /* 3. Render Professional Luxury Transaction List */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {filteredTransactions.map((tx) => {
              const Icon = getCategoryIcon(tx.category, tx.type);
              const isIncome = tx.type === 'income';

              return (
                <div 
                  key={tx.id} 
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '16px',
                    padding: '14px 18px',
                    background: 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid rgba(255, 255, 255, 0.05)',
                    borderRadius: '14px',
                    transition: 'all 0.2s ease',
                    minWidth: 0,
                    width: '100%',
                    boxSizing: 'border-box'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.04)';
                    e.currentTarget.style.borderColor = 'rgba(212, 157, 79, 0.25)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.02)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.05)';
                  }}
                >
                  {/* Left block: Icon + Details */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0, flex: 1 }}>
                    {/* Category Avatar Box */}
                    <div 
                      style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '12px',
                        background: isIncome ? 'rgba(34, 197, 94, 0.12)' : 'rgba(212, 157, 79, 0.12)',
                        border: isIncome ? '1px solid rgba(34, 197, 94, 0.3)' : '1px solid rgba(212, 157, 79, 0.3)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                    >
                      <Icon size={20} color={isIncome ? 'var(--success)' : 'var(--primary)'} />
                    </div>

                    {/* Titles and metadata */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                        <h4 
                          style={{
                            margin: 0,
                            fontSize: '0.98rem',
                            fontWeight: 600,
                            color: 'var(--text-primary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            fontFamily: 'inherit'
                          }}
                          title={tx.description || tx.category}
                        >
                          {tx.description || tx.category}
                        </h4>
                        <span style={{
                          fontSize: '0.7rem',
                          padding: '1px 7px',
                          borderRadius: '5px',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          background: isIncome ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                          color: isIncome ? 'var(--success)' : 'var(--danger)',
                          border: isIncome ? '1px solid rgba(34, 197, 94, 0.25)' : '1px solid rgba(239, 68, 68, 0.25)',
                          flexShrink: 0
                        }}>
                          {tx.type}
                        </span>
                      </div>

                      <span style={{
                        fontSize: '0.8rem',
                        color: 'var(--text-secondary)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}>
                        <span>{formatDateDisplay(tx.date)}</span>
                        <span style={{ opacity: 0.5 }}>•</span>
                        <span>{tx.category}</span>
                      </span>
                    </div>
                  </div>

                  {/* Right block: Amount + Edit & Delete Actions */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexShrink: 0, justifyContent: 'flex-end' }}>
                    <div 
                      className="font-numeric"
                      style={{ 
                        fontSize: '1.05rem',
                        fontWeight: 700,
                        color: isIncome ? 'var(--success)' : 'var(--danger)',
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        letterSpacing: '-0.02em',
                        fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
                        fontVariantNumeric: 'tabular-nums',
                        fontFeatureSettings: "'tnum' 1, 'cv01' 1, 'cv02' 1"
                      }}
                      title={`${isIncome ? '+' : '-'} ${formatCurrency(tx.amount)}`}
                    >
                      {isIncome ? '+' : '-'} {formatCurrency(tx.amount)}
                    </div>

                    {/* Action buttons */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                      <button
                        onClick={() => {
                          setTransactionToEdit(tx);
                          setIsModalOpen(true);
                        }}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--primary)',
                          cursor: 'pointer',
                          padding: '7px',
                          borderRadius: '8px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: 0.8,
                          transition: 'all 0.2s ease'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.opacity = '1';
                          e.currentTarget.style.backgroundColor = 'rgba(212, 157, 79, 0.15)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.opacity = '0.8';
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }}
                        title="Edit transaction"
                        aria-label="Edit transaction"
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        onClick={() => setDeleteConfirmTx(tx)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--danger)',
                          cursor: 'pointer',
                          padding: '7px',
                          borderRadius: '8px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: 0.8,
                          transition: 'all 0.2s ease'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.opacity = '1';
                          e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.15)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.opacity = '0.8';
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }}
                        title="Delete transaction"
                        aria-label="Delete transaction"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Transaction Modal */}
      <AddTransactionModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setTransactionToEdit(null);
        }}
        onTransactionAdded={handleAddTransaction}
        onTransactionUpdated={handleUpdateTransaction}
        transactionToEdit={transactionToEdit}
      />

      {/* Delete Confirmation Modal */}
      {deleteConfirmTx && (
        <div className="modal-overlay animate-fade-in" onClick={() => setDeleteConfirmTx(null)}>
          <div 
            className="modal-content glass" 
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '420px',
              padding: '28px',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              boxShadow: '0 20px 50px rgba(0,0,0,0.7)',
              position: 'relative'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div style={{
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                background: 'rgba(239, 68, 68, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                <AlertTriangle size={22} color="var(--danger)" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.25rem', color: '#FFF' }}>Delete Transaction</h3>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Permanent action</span>
              </div>
            </div>

            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '18px', lineHeight: '1.5' }}>
              Are you sure you want to delete this transaction? This action cannot be undone and will update your dashboard calculations immediately.
            </p>

            <div style={{
              padding: '12px 14px',
              borderRadius: '10px',
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.06)',
              marginBottom: '24px'
            }}>
              <div style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                {deleteConfirmTx.description || deleteConfirmTx.category}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px', fontSize: '0.85rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>{formatDateDisplay(deleteConfirmTx.date)} • {deleteConfirmTx.category}</span>
                <span className="font-numeric" style={{ fontWeight: 700, color: deleteConfirmTx.type === 'income' ? 'var(--success)' : 'var(--danger)', fontVariantNumeric: 'tabular-nums' }}>
                  {deleteConfirmTx.type === 'income' ? '+' : '-'} {formatCurrency(deleteConfirmTx.amount)}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setDeleteConfirmTx(null)}
                className="btn btn-secondary"
                style={{ padding: '9px 18px', fontSize: '0.9rem' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                style={{
                  background: 'var(--danger)',
                  color: '#FFF',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '9px 20px',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'opacity 0.2s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.opacity = '0.9'}
                onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
              >
                <Trash2 size={16} /> Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
