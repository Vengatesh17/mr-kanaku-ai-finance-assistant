// Transaction Service for persistent user financial data

const STORAGE_KEY_PREFIX = 'mr_kanaku_transactions_';

export const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Housing & Rent',
  'Utilities',
  'Transportation',
  'Shopping',
  'Entertainment',
  'Healthcare',
  'Education',
  'Personal Care',
  'Investments',
  'Other Expense'
];

export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Business',
  'Investments & Dividends',
  'Rental Income',
  'Bonus & Gifts',
  'Other Income'
];

export const ALL_CATEGORIES = [
  ...EXPENSE_CATEGORIES,
  ...INCOME_CATEGORIES
];

export const CATEGORY_COLORS = {
  'Food & Dining': '#D49D4F',
  'Housing & Rent': '#A67B38',
  'Utilities': '#F59E0B',
  'Transportation': '#3B82F6',
  'Shopping': '#EC4899',
  'Entertainment': '#8B5CF6',
  'Healthcare': '#10B981',
  'Education': '#06B6D4',
  'Personal Care': '#F43F5E',
  'Investments': '#6366F1',
  'Other Expense': '#6B7280',
  'Salary': '#22C55E',
  'Freelance': '#10B981',
  'Business': '#D49D4F',
  'Investments & Dividends': '#6366F1',
  'Rental Income': '#3B82F6',
  'Bonus & Gifts': '#F59E0B',
  'Other Income': '#9CA3AF',
};

const getStorageKey = (userId = 'default_user') => `${STORAGE_KEY_PREFIX}${userId}`;

export const transactionService = {
  getCurrentUserId() {
    try {
      const email = localStorage.getItem('mr_kanaku_user_email');
      if (email && email.trim()) {
        return email.trim().toLowerCase();
      }
      const token = localStorage.getItem('auth_token');
      if (token && token.trim()) {
        const storedUser = localStorage.getItem('mr_kanaku_user_id');
        if (storedUser) return storedUser;
      }
    } catch (err) {
      console.error('Error fetching current user ID:', err);
    }
    return 'default_user';
  },

  notifySubscribers() {
    try {
      window.dispatchEvent(new CustomEvent('mr_kanaku_transactions_updated'));
    } catch (err) {
      console.error('Failed to dispatch update event:', err);
    }
  },

  subscribe(callback) {
    const handler = () => callback();
    window.addEventListener('mr_kanaku_transactions_updated', handler);
    return () => window.removeEventListener('mr_kanaku_transactions_updated', handler);
  },

  getTransactions(userId) {
    const uid = userId || this.getCurrentUserId();
    try {
      const data = localStorage.getItem(getStorageKey(uid));
      return data ? JSON.parse(data) : [];
    } catch (err) {
      console.error('Failed to load transactions:', err);
      return [];
    }
  },

  // Ensure initial transaction state is populated with the default baseline monthly income if empty
  ensureInitialized(yearMonth, defaultIncome = 30000, userId) {
    const uid = userId || this.getCurrentUserId();
    const transactions = this.getTransactions(uid);
    if (!transactions || transactions.length === 0) {
      const ym = yearMonth || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
      const initialTx = {
        id: 'tx_income_init_' + Date.now(),
        userId: uid,
        type: 'income',
        amount: Math.max(0, parseFloat(defaultIncome) || 30000),
        category: 'Salary',
        description: 'Monthly Income',
        date: `${ym}-01`,
        createdAt: new Date().toISOString()
      };
      localStorage.setItem(getStorageKey(uid), JSON.stringify([initialTx]));
      this.notifySubscribers();
      return [initialTx];
    }
    return transactions;
  },

  // Synchronize monthly income between budget and transaction ledger
  syncMonthlyIncomeTransaction(yearMonth, incomeAmount, userId) {
    const uid = userId || this.getCurrentUserId();
    const transactions = this.getTransactions(uid);
    const targetAmount = Math.max(0, parseFloat(incomeAmount) || 0);
    const datePrefix = yearMonth; // e.g. '2026-09'

    // Look for existing primary monthly income / salary transaction for this month
    const existingIndex = transactions.findIndex(t => {
      if (t.type !== 'income') return false;
      const tDate = String(t.date || '');
      const isSameMonth = tDate.startsWith(datePrefix);
      const isSalaryOrMonthly = t.category === 'Salary' || (t.description && t.description.toLowerCase().includes('monthly income'));
      return isSameMonth && isSalaryOrMonthly;
    });

    if (existingIndex !== -1) {
      if (targetAmount > 0) {
        transactions[existingIndex] = {
          ...transactions[existingIndex],
          amount: targetAmount,
          updatedAt: new Date().toISOString()
        };
      } else {
        transactions.splice(existingIndex, 1);
      }
    } else if (targetAmount > 0) {
      const newIncomeTx = {
        id: 'tx_income_' + yearMonth.replace('-', '_') + '_' + Date.now(),
        userId: uid,
        type: 'income',
        amount: targetAmount,
        category: 'Salary',
        description: 'Monthly Income',
        date: `${yearMonth}-01`,
        createdAt: new Date().toISOString()
      };
      transactions.unshift(newIncomeTx);
    }

    localStorage.setItem(getStorageKey(uid), JSON.stringify(transactions));
    this.notifySubscribers();
  },

  addTransaction(transactionData, userId) {
    const uid = userId || this.getCurrentUserId();
    const transactions = this.getTransactions(uid);
    const newTransaction = {
      id: 'tx_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
      userId: uid,
      type: transactionData.type, // 'income' | 'expense'
      amount: parseFloat(transactionData.amount) || 0,
      category: (transactionData.category || 'Other Expense').trim(),
      description: (transactionData.description || '').trim(),
      date: transactionData.date || new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString()
    };

    const updated = [newTransaction, ...transactions];
    localStorage.setItem(getStorageKey(uid), JSON.stringify(updated));
    this.notifySubscribers();
    return newTransaction;
  },

  updateTransaction(id, updatedData, userId) {
    const uid = userId || this.getCurrentUserId();
    const transactions = this.getTransactions(uid);
    const index = transactions.findIndex(t => t.id === id);
    if (index === -1) {
      throw new Error('Transaction not found');
    }

    const updatedTx = {
      ...transactions[index],
      type: updatedData.type,
      amount: parseFloat(updatedData.amount) || 0,
      category: (updatedData.category || 'Other Expense').trim(),
      description: (updatedData.description || '').trim(),
      date: updatedData.date || transactions[index].date,
      updatedAt: new Date().toISOString()
    };

    const updated = [...transactions];
    updated[index] = updatedTx;

    localStorage.setItem(getStorageKey(uid), JSON.stringify(updated));
    this.notifySubscribers();
    return updatedTx;
  },

  deleteTransaction(id, userId) {
    const uid = userId || this.getCurrentUserId();
    const transactions = this.getTransactions(uid);
    const updated = transactions.filter(t => t.id !== id);
    localStorage.setItem(getStorageKey(uid), JSON.stringify(updated));
    this.notifySubscribers();
    return updated;
  },

  // Calculate calculations for specified period or date safely
  getFinancialSummary(userId, periodOrDate = 'this_month') {
    const uid = userId || this.getCurrentUserId();
    const transactions = this.getTransactions(uid);
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1; // 1-12

    let period = 'this_month';
    let targetYear = currentYear;
    let targetMonth = currentMonth;

    if (periodOrDate instanceof Date) {
      targetYear = periodOrDate.getFullYear();
      targetMonth = periodOrDate.getMonth() + 1;
      period = 'custom_date';
    } else if (typeof periodOrDate === 'string') {
      period = periodOrDate;
      if (period === 'last_month') {
        if (currentMonth === 1) {
          targetMonth = 12;
          targetYear = currentYear - 1;
        } else {
          targetMonth = currentMonth - 1;
        }
      }
    }

    let totalIncomeAllTime = 0;
    let totalExpensesAllTime = 0;
    let periodIncome = 0;
    let periodExpenses = 0;
    let currentMonthIncome = 0;
    let currentMonthExpenses = 0;
    const categoryExpenseMap = {};

    transactions.forEach((tx) => {
      if (!tx) return;
      const amount = parseFloat(tx.amount) || 0;
      const isIncome = tx.type === 'income';

      // 1. All-time dynamic summation
      if (isIncome) {
        totalIncomeAllTime += amount;
      } else {
        totalExpensesAllTime += amount;
      }

      // Date parsing helper
      let txYear = currentYear;
      let txMonth = currentMonth;
      if (tx.date) {
        const parts = String(tx.date).split(/[-/T]/);
        if (parts.length >= 2) {
          txYear = parseInt(parts[0], 10);
          txMonth = parseInt(parts[1], 10);
        }
      }

      // Always track current month income and expenses
      if (txYear === currentYear && txMonth === currentMonth) {
        if (isIncome) {
          currentMonthIncome += amount;
        } else {
          currentMonthExpenses += amount;
        }
      }

      // Filter for selected period breakdown
      let matchesPeriod = false;
      if (period === 'this_month') {
        matchesPeriod = (txYear === currentYear && txMonth === currentMonth);
      } else if (period === 'last_month') {
        matchesPeriod = (txYear === targetYear && txMonth === targetMonth);
      } else if (period === 'this_year') {
        matchesPeriod = (txYear === currentYear);
      } else if (period === 'all_time') {
        matchesPeriod = true;
      } else if (period === 'custom_date') {
        matchesPeriod = (txYear === targetYear && txMonth === targetMonth);
      } else {
        matchesPeriod = (txYear === currentYear && txMonth === currentMonth);
      }

      if (matchesPeriod) {
        if (isIncome) {
          periodIncome += amount;
        } else {
          periodExpenses += amount;
          const cat = tx.category || 'Other Expense';
          categoryExpenseMap[cat] = (categoryExpenseMap[cat] || 0) + amount;
        }
      }
    });

    // Total Balance = Total Income from all recorded income transactions - Total Expenses from all recorded expense transactions
    const totalBalance = totalIncomeAllTime - totalExpensesAllTime;

    // Harmonious gold/amber/bronze palette matching the spending overview design
    const SPENDING_GOLD_PALETTE = [
      '#F4CE64', // Bright Gold (Housing / primary)
      '#E5B842', // Warm Gold (Food)
      '#C59434', // Golden Bronze (Utilities)
      '#8A6229', // Deep Bronze (Transport)
      '#5A4525', // Dark Bronze / Taupe (Others)
      '#DFA752', // Soft Amber
      '#A87B32', // Medium Bronze
      '#6E5325'  // Muted Bronze
    ];

    // Build spending breakdown by category for the period
    const categoryBreakdown = Object.entries(categoryExpenseMap)
      .map(([category, amount]) => {
        const percent = periodExpenses > 0 ? (amount / periodExpenses) * 100 : 0;
        return {
          category,
          amount,
          percent: Math.round(percent),
          rawPercent: percent
        };
      })
      .sort((a, b) => b.amount - a.amount)
      .map((item, index) => ({
        ...item,
        color: SPENDING_GOLD_PALETTE[index % SPENDING_GOLD_PALETTE.length]
      }));

    return {
      totalBalance,
      totalIncomeAllTime,
      totalExpensesAllTime,
      monthlyIncome: currentMonthIncome,
      monthlyExpenses: currentMonthExpenses,
      periodIncome,
      periodExpenses,
      categoryBreakdown: categoryBreakdown || [],
      transactions: transactions || []
    };
  },

  getBalanceSummary(userId) {
    const summary = this.getFinancialSummary(userId);
    return {
      totalBalance: summary.totalBalance,
      totalIncome: summary.totalIncomeAllTime,
      totalExpenses: summary.totalExpensesAllTime,
      monthlyIncome: summary.monthlyIncome,
      monthlyExpenses: summary.monthlyExpenses
    };
  }
};

