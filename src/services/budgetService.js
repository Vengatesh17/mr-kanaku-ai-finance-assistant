// Budget Service for persistent user budget plans and category allocations

const STORAGE_KEY_PREFIX = 'mr_kanaku_budgets_';
const GOALS_STORAGE_KEY_PREFIX = 'mr_kanaku_goals_';

export const DEFAULT_BUDGET_CATEGORIES = [
  { id: 'cat_food', name: 'Food & Dining', budget: 6000, planned: 5000, color: '#D49D4F', icon: 'Utensils' },
  { id: 'cat_rent', name: 'Rent & Housing', budget: 4000, planned: 4000, color: '#A67B38', icon: 'Home' },
  { id: 'cat_transport', name: 'Transport', budget: 3500, planned: 3000, color: '#3B82F6', icon: 'Car' },
  { id: 'cat_utilities', name: 'Utilities', budget: 2500, planned: 2000, color: '#F59E0B', icon: 'Zap' },
  { id: 'cat_shopping', name: 'Shopping', budget: 3000, planned: 2000, color: '#EC4899', icon: 'ShoppingBag' },
  { id: 'cat_health', name: 'Health', budget: 1500, planned: 1000, color: '#10B981', icon: 'HeartPulse' },
  { id: 'cat_entertainment', name: 'Entertainment', budget: 1500, planned: 1000, color: '#8B5CF6', icon: 'Film' },
  { id: 'cat_other', name: 'Other', budget: 1500, planned: 1000, color: '#6B7280', icon: 'MoreHorizontal' }
];

export const CATEGORY_COLOR_PALETTE = [
  '#D49D4F',
  '#A67B38',
  '#3B82F6',
  '#F59E0B',
  '#EC4899',
  '#10B981',
  '#8B5CF6',
  '#06B6D4',
  '#F43F5E',
  '#6366F1',
  '#6B7280',
  '#FBBF24'
];

export const PRESET_CATEGORY_OPTIONS = [
  { name: 'Food & Dining', icon: 'Utensils', defaultColor: '#D49D4F' },
  { name: 'Rent & Housing', icon: 'Home', defaultColor: '#A67B38' },
  { name: 'Transport', icon: 'Car', defaultColor: '#3B82F6' },
  { name: 'Utilities', icon: 'Zap', defaultColor: '#F59E0B' },
  { name: 'Shopping', icon: 'ShoppingBag', defaultColor: '#EC4899' },
  { name: 'Health', icon: 'HeartPulse', defaultColor: '#10B981' },
  { name: 'Entertainment', icon: 'Film', defaultColor: '#8B5CF6' },
  { name: 'Education', icon: 'BookOpen', defaultColor: '#06B6D4' },
  { name: 'Travel', icon: 'Plane', defaultColor: '#F43F5E' },
  { name: 'Other', icon: 'MoreHorizontal', defaultColor: '#6B7280' }
];

const getStorageKey = (userId = 'default_user') => `${STORAGE_KEY_PREFIX}${userId}`;
const getGoalsStorageKey = (userId = 'default_user') => `${GOALS_STORAGE_KEY_PREFIX}${userId}`;

export const budgetService = {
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
      window.dispatchEvent(new CustomEvent('mr_kanaku_budgets_updated'));
    } catch (err) {
      console.error('Failed to dispatch budget update event:', err);
    }
  },

  subscribe(callback) {
    const handler = () => callback();
    window.addEventListener('mr_kanaku_budgets_updated', handler);
    return () => window.removeEventListener('mr_kanaku_budgets_updated', handler);
  },

  getAllBudgets(userId) {
    const uid = userId || this.getCurrentUserId();
    try {
      const data = localStorage.getItem(getStorageKey(uid));
      return data ? JSON.parse(data) : {};
    } catch (err) {
      console.error('Failed to load budgets:', err);
      return {};
    }
  },

  getMonthlyBudget(yearMonth, userId) {
    const uid = userId || this.getCurrentUserId();
    const allBudgets = this.getAllBudgets(uid);
    
    if (allBudgets && allBudgets[yearMonth]) {
      return allBudgets[yearMonth];
    }

    // Default template budget for month matching prompt:
    // Income: ₹30,000.00, Planned Expenses: ₹18,000.00, Expected Savings: ₹12,000.00
    const defaultData = {
      yearMonth,
      monthlyIncome: 30000,
      categories: JSON.parse(JSON.stringify(DEFAULT_BUDGET_CATEGORIES)),
      updatedAt: new Date().toISOString()
    };

    allBudgets[yearMonth] = defaultData;
    try {
      localStorage.setItem(getStorageKey(uid), JSON.stringify(allBudgets));
    } catch (e) {
      console.error('Failed to save default monthly budget:', e);
    }
    return defaultData;
  },

  saveMonthlyBudget(yearMonth, budgetData, userId) {
    const uid = userId || this.getCurrentUserId();
    const allBudgets = this.getAllBudgets(uid);
    allBudgets[yearMonth] = {
      ...budgetData,
      yearMonth,
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem(getStorageKey(uid), JSON.stringify(allBudgets));
    this.notifySubscribers();
    return allBudgets[yearMonth];
  },

  updateMonthlyIncome(yearMonth, income, userId) {
    const uid = userId || this.getCurrentUserId();
    const budget = this.getMonthlyBudget(yearMonth, uid);
    budget.monthlyIncome = Math.max(0, parseFloat(income) || 0);
    return this.saveMonthlyBudget(yearMonth, budget, uid);
  },

  addCategory(yearMonth, categoryData, userId) {
    const uid = userId || this.getCurrentUserId();
    const budget = this.getMonthlyBudget(yearMonth, uid);
    
    const matchedPreset = PRESET_CATEGORY_OPTIONS.find(
      p => p.name.toLowerCase() === categoryData.name.trim().toLowerCase()
    );

    const colorIndex = budget.categories.length % CATEGORY_COLOR_PALETTE.length;
    const newCategory = {
      id: 'cat_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
      name: categoryData.name.trim(),
      budget: Math.max(0, parseFloat(categoryData.budget) || 0),
      planned: Math.max(0, parseFloat(categoryData.planned) || 0),
      color: categoryData.color || (matchedPreset?.defaultColor || CATEGORY_COLOR_PALETTE[colorIndex]),
      icon: categoryData.icon || (matchedPreset?.icon || 'Layers')
    };

    budget.categories.push(newCategory);
    return this.saveMonthlyBudget(yearMonth, budget, uid);
  },

  updateCategory(yearMonth, categoryId, updatedData, userId) {
    const uid = userId || this.getCurrentUserId();
    const budget = this.getMonthlyBudget(yearMonth, uid);
    const index = budget.categories.findIndex(c => c.id === categoryId);
    
    if (index !== -1) {
      const existing = budget.categories[index];
      const matchedPreset = PRESET_CATEGORY_OPTIONS.find(
        p => p.name.toLowerCase() === (updatedData.name || existing.name).trim().toLowerCase()
      );

      budget.categories[index] = {
        ...existing,
        name: updatedData.name ? updatedData.name.trim() : existing.name,
        budget: updatedData.budget !== undefined ? Math.max(0, parseFloat(updatedData.budget) || 0) : existing.budget,
        planned: updatedData.planned !== undefined ? Math.max(0, parseFloat(updatedData.planned) || 0) : existing.planned,
        color: updatedData.color || existing.color,
        icon: updatedData.icon || matchedPreset?.icon || existing.icon || 'Layers'
      };
      return this.saveMonthlyBudget(yearMonth, budget, uid);
    }
    return budget;
  },

  deleteCategory(yearMonth, categoryId, userId) {
    const uid = userId || this.getCurrentUserId();
    const budget = this.getMonthlyBudget(yearMonth, uid);
    budget.categories = budget.categories.filter(c => c.id !== categoryId);
    return this.saveMonthlyBudget(yearMonth, budget, uid);
  },

  applyRecommendedBudget(yearMonth, income, userId) {
    const uid = userId || this.getCurrentUserId();
    const inc = Math.max(1000, parseFloat(income) || 30000);
    
    // 50/30/20 proportions: 50% Needs, 30% Wants, 20% Projected Savings
    const recommendedCategories = [
      { id: 'cat_food', name: 'Food & Dining', budget: Math.round(inc * 0.20), planned: Math.round(inc * 0.18), color: '#D49D4F', icon: 'Utensils' },
      { id: 'cat_rent', name: 'Rent & Housing', budget: Math.round(inc * 0.15), planned: Math.round(inc * 0.14), color: '#A67B38', icon: 'Home' },
      { id: 'cat_transport', name: 'Transport', budget: Math.round(inc * 0.10), planned: Math.round(inc * 0.10), color: '#3B82F6', icon: 'Car' },
      { id: 'cat_utilities', name: 'Utilities', budget: Math.round(inc * 0.08), planned: Math.round(inc * 0.08), color: '#F59E0B', icon: 'Zap' },
      { id: 'cat_shopping', name: 'Shopping', budget: Math.round(inc * 0.10), planned: Math.round(inc * 0.10), color: '#EC4899', icon: 'ShoppingBag' },
      { id: 'cat_health', name: 'Health', budget: Math.round(inc * 0.07), planned: Math.round(inc * 0.07), color: '#10B981', icon: 'HeartPulse' },
      { id: 'cat_entertainment', name: 'Entertainment', budget: Math.round(inc * 0.07), planned: Math.round(inc * 0.07), color: '#8B5CF6', icon: 'Film' },
      { id: 'cat_other', name: 'Other', budget: Math.round(inc * 0.06), planned: Math.round(inc * 0.06), color: '#6B7280', icon: 'MoreHorizontal' }
    ];

    const budgetData = {
      yearMonth,
      monthlyIncome: inc,
      categories: recommendedCategories,
      updatedAt: new Date().toISOString()
    };

    return this.saveMonthlyBudget(yearMonth, budgetData, uid);
  },

  // Savings Goals Management
  getSavingsGoals(userId) {
    const uid = userId || this.getCurrentUserId();
    try {
      const data = localStorage.getItem(getGoalsStorageKey(uid));
      return data ? JSON.parse(data) : [
        {
          id: 'goal_1',
          name: 'Emergency Fund',
          targetAmount: 100000,
          currentAmount: 36000,
          targetDate: '2026-12-31',
          category: 'Safety'
        }
      ];
    } catch (e) {
      return [];
    }
  },

  addSavingsGoal(goalData, userId) {
    const uid = userId || this.getCurrentUserId();
    const goals = this.getSavingsGoals(uid);
    const newGoal = {
      id: 'goal_' + Date.now(),
      name: goalData.name.trim(),
      targetAmount: Math.max(0, parseFloat(goalData.targetAmount) || 0),
      currentAmount: Math.max(0, parseFloat(goalData.currentAmount) || 0),
      targetDate: goalData.targetDate || '',
      category: goalData.category || 'Savings',
      createdAt: new Date().toISOString()
    };
    const updated = [newGoal, ...goals];
    try {
      localStorage.setItem(getGoalsStorageKey(uid), JSON.stringify(updated));
    } catch (e) {
      console.error('Failed to save goal:', e);
    }
    return newGoal;
  }
};
