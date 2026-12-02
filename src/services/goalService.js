// Goal Service for persistent user goals and target allocations

const STORAGE_KEY_PREFIX = 'mr_kanaku_goals_';

export const GOAL_CATEGORIES = [
  'Emergency',
  'Travel',
  'Education',
  'Vehicle',
  'Electronics',
  'Home',
  'Gaming PC',
  'Other'
];

export const GOAL_CATEGORY_ICONS = {
  'Emergency': 'ShieldCheck',
  'Travel': 'Plane',
  'Education': 'GraduationCap',
  'Vehicle': 'Car',
  'Electronics': 'Smartphone',
  'Home': 'Home',
  'Gaming PC': 'Gamepad2',
  'Other': 'Target'
};

export const INITIAL_SAMPLE_GOALS = [
  {
    id: 'goal_sample_1',
    name: 'Gaming PC',
    category: 'Gaming PC',
    icon: 'Gamepad2',
    targetAmount: 100000,
    currentAmount: 30000,
    targetDate: '2026-12-31',
    createdAt: '2026-01-15T00:00:00.000Z'
  },
  {
    id: 'goal_sample_2',
    name: 'New Phone',
    category: 'Electronics',
    icon: 'Smartphone',
    targetAmount: 80000,
    currentAmount: 45000,
    targetDate: '2026-11-30',
    createdAt: '2026-02-01T00:00:00.000Z'
  },
  {
    id: 'goal_sample_3',
    name: 'Vacation Trip',
    category: 'Travel',
    icon: 'Plane',
    targetAmount: 150000,
    currentAmount: 60000,
    targetDate: '2027-04-15',
    createdAt: '2026-03-10T00:00:00.000Z'
  },
  {
    id: 'goal_sample_4',
    name: 'House Down Payment',
    category: 'Home',
    icon: 'Home',
    targetAmount: 2500000,
    currentAmount: 500000,
    targetDate: '2028-12-31',
    createdAt: '2026-01-01T00:00:00.000Z'
  }
];

const getStorageKey = (userId = 'default_user') => `${STORAGE_KEY_PREFIX}${userId}`;

export const goalService = {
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
      window.dispatchEvent(new CustomEvent('mr_kanaku_goals_updated'));
    } catch (err) {
      console.error('Failed to dispatch goals update event:', err);
    }
  },

  subscribe(callback) {
    const handler = () => callback();
    window.addEventListener('mr_kanaku_goals_updated', handler);
    return () => window.removeEventListener('mr_kanaku_goals_updated', handler);
  },

  getGoals(userId) {
    const uid = userId || this.getCurrentUserId();
    try {
      const data = localStorage.getItem(getStorageKey(uid));
      if (data) {
        const parsed = JSON.parse(data);
        const normalized = parsed.map(g => {
          if (g.category === 'Gaming' || g.category === 'PC') {
            return { ...g, category: 'Gaming PC' };
          }
          return g;
        });
        return normalized;
      }
      // Populate initial sample goals if none exist
      localStorage.setItem(getStorageKey(uid), JSON.stringify(INITIAL_SAMPLE_GOALS));
      return INITIAL_SAMPLE_GOALS;
    } catch (err) {
      console.error('Failed to load goals:', err);
      return INITIAL_SAMPLE_GOALS;
    }
  },

  addGoal(goalData, userId) {
    const uid = userId || this.getCurrentUserId();
    const goals = this.getGoals(uid);
    const category = goalData.category || 'Other';
    const newGoal = {
      id: 'goal_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
      name: (goalData.name || 'New Goal').trim(),
      category: category,
      icon: goalData.icon || GOAL_CATEGORY_ICONS[category] || 'Target',
      targetAmount: Math.max(1, parseFloat(goalData.targetAmount) || 0),
      currentAmount: Math.max(0, parseFloat(goalData.currentAmount) || 0),
      targetDate: goalData.targetDate || '',
      createdAt: new Date().toISOString()
    };

    const updated = [newGoal, ...goals];
    localStorage.setItem(getStorageKey(uid), JSON.stringify(updated));
    this.notifySubscribers();
    return newGoal;
  },

  updateGoal(id, updatedData, userId) {
    const uid = userId || this.getCurrentUserId();
    const goals = this.getGoals(uid);
    const index = goals.findIndex(g => g.id === id);
    if (index === -1) {
      throw new Error('Goal not found');
    }

    const category = updatedData.category || goals[index].category || 'Other';
    const updatedGoal = {
      ...goals[index],
      name: updatedData.name ? updatedData.name.trim() : goals[index].name,
      category: category,
      icon: updatedData.icon || GOAL_CATEGORY_ICONS[category] || goals[index].icon || 'Target',
      targetAmount: updatedData.targetAmount !== undefined ? Math.max(1, parseFloat(updatedData.targetAmount) || 0) : goals[index].targetAmount,
      currentAmount: updatedData.currentAmount !== undefined ? Math.max(0, parseFloat(updatedData.currentAmount) || 0) : goals[index].currentAmount,
      targetDate: updatedData.targetDate !== undefined ? updatedData.targetDate : goals[index].targetDate,
      updatedAt: new Date().toISOString()
    };

    const updated = [...goals];
    updated[index] = updatedGoal;
    localStorage.setItem(getStorageKey(uid), JSON.stringify(updated));
    this.notifySubscribers();
    return updatedGoal;
  },

  deleteGoal(id, userId) {
    const uid = userId || this.getCurrentUserId();
    const goals = this.getGoals(uid);
    const updated = goals.filter(g => g.id !== id);
    localStorage.setItem(getStorageKey(uid), JSON.stringify(updated));
    this.notifySubscribers();
    return updated;
  },

  addMoneyToGoal(id, amountToAdd, userId) {
    const uid = userId || this.getCurrentUserId();
    const goals = this.getGoals(uid);
    const index = goals.findIndex(g => g.id === id);
    if (index === -1) {
      throw new Error('Goal not found');
    }

    const addVal = Math.max(0, parseFloat(amountToAdd) || 0);
    const current = parseFloat(goals[index].currentAmount) || 0;
    const newAmount = current + addVal;

    const updatedGoal = {
      ...goals[index],
      currentAmount: newAmount,
      updatedAt: new Date().toISOString()
    };

    const updated = [...goals];
    updated[index] = updatedGoal;
    localStorage.setItem(getStorageKey(uid), JSON.stringify(updated));
    this.notifySubscribers();
    return updatedGoal;
  },

  getGoalsSummary(userId) {
    const goals = this.getGoals(userId);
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
  }
};
