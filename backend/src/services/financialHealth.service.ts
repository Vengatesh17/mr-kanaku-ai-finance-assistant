import { Budget, Goal, Transaction } from '../models/index.js';

export const FORMULA_VERSION = '1.0.0';
export const DEFAULT_SAVINGS_TARGET_PCT = 20;
export const MIN_STABILITY_MONTHS = 3;
export const STABILITY_LOOKBACK_MONTHS = 6;

export type FinancialHealthClassification =
  | 'Excellent'
  | 'Very Good'
  | 'Good'
  | 'Needs Improvement'
  | 'Financial Risk'
  | 'Insufficient Data';

export type DataCompletenessStatus = 'complete' | 'provisional' | 'insufficient_data';

export interface HealthTransactionInput {
  type?: string;
  amount?: number;
  category?: string;
  description?: string;
  date?: string;
  deleted?: boolean;
}

export interface HealthBudgetCategoryInput {
  id?: string;
  name?: string;
  budget?: number;
  planned?: number;
}

export interface HealthBudgetInput {
  yearMonth: string;
  monthlyIncome?: number;
  categories?: HealthBudgetCategoryInput[];
}

export interface HealthGoalInput {
  name?: string;
  category?: string;
  targetAmount?: number;
  currentAmount?: number;
  targetDate?: string;
  createdAt?: Date | string;
}

export interface ComponentScoreResult {
  key: 'savingsRate' | 'expenseManagement' | 'budgetDiscipline' | 'goalProgress' | 'financialStability';
  label: string;
  score: number | null;
  maxPoints: number;
  available: boolean;
  status: 'available' | 'unavailable';
  reason?: string;
  metrics: Record<string, unknown>;
}

export interface FinancialHealthCalculationInput {
  year: number;
  month: number; // 1..12
  savingsTargetPct?: number;
  transactions: HealthTransactionInput[];
  budget: HealthBudgetInput | null;
  goals: HealthGoalInput[];
  asOfDate?: Date;
}

export interface FinancialHealthResult {
  disclaimer: string;
  formulaVersion: string;
  period: {
    year: number;
    month: number;
    yearMonth: string;
    savingsTargetPct: number;
  };
  score: number | null;
  rawScore: number | null;
  availableWeight: number;
  totalPossibleWeight: number;
  dataCoveragePct: number;
  isProvisional: boolean;
  classification: FinancialHealthClassification;
  dataCompleteness: DataCompletenessStatus;
  missingInformation: string[];
  summary: {
    actualIncome: number;
    actualExpenses: number;
    actualSavings: number;
    savingsRatePct: number | null;
    budgetUtilizationPct: number | null;
    goalProgressPct: number | null;
    transactionCount: number;
    incomeTransactionCount: number;
    expenseTransactionCount: number;
    historyMonthsObserved: number;
  };
  dataQuality: {
    excludedInvalid: number;
    excludedDeleted: number;
    excludedInternalTransfers: number;
    excludedDuplicates: number;
    refundsNettedCount: number;
    refundsNettedAmount: number;
  };
  components: {
    savingsRate: ComponentScoreResult;
    expenseManagement: ComponentScoreResult;
    budgetDiscipline: ComponentScoreResult;
    goalProgress: ComponentScoreResult;
    financialStability: ComponentScoreResult;
  };
  calculatedAt: string;
}

export class FinancialHealthValidationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

// ==========================================
// Numeric & Date Helpers
// ==========================================
const round2 = (value: number): number => {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
};

const clamp = (value: number, min: number, max: number): number => {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
};

const pad2 = (n: number): string => String(n).padStart(2, '0');

const formatYearMonth = (year: number, month: number): string => `${year}-${pad2(month)}`;

const isValidDateStr = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
};

const listTrailingYearMonths = (year: number, month: number, count: number): string[] => {
  const result: string[] = [];
  let y = year;
  let m = month;
  for (let i = 0; i < count; i += 1) {
    result.unshift(formatYearMonth(y, m));
    m -= 1;
    if (m < 1) {
      m = 12;
      y -= 1;
    }
  }
  return result;
};

const computeStdDev = (values: number[]): number => {
  if (values.length < 2) return 0;
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
};

// ==========================================
// Category Normalization & Classification
// ==========================================
const INTERNAL_TRANSFER_REGEX =
  /\b(internal\s*transfer|self\s*transfer|own\s*account|account\s*transfer|transfer\s*(to|from)\s*(savings|self|own|bank|wallet))\b/i;

const REFUND_REGEX = /\b(refund|cashback|reversal|reimburs(?:e|ement)?|chargeback)\b/i;

const CATEGORY_ALIAS_MAP: Record<string, string> = {
  food: 'food',
  'food & dining': 'food',
  dining: 'food',
  groceries: 'food',
  grocery: 'food',
  'housing & rent': 'housing',
  'rent & housing': 'housing',
  housing: 'housing',
  rent: 'housing',
  utilities: 'utilities',
  utility: 'utilities',
  bills: 'utilities',
  'bills & utilities': 'utilities',
  electricity: 'utilities',
  water: 'utilities',
  internet: 'utilities',
  phone: 'utilities',
  transportation: 'transport',
  transport: 'transport',
  commute: 'transport',
  fuel: 'transport',
  healthcare: 'health',
  health: 'health',
  medical: 'health',
  medicine: 'health',
  shopping: 'shopping',
  entertainment: 'entertainment',
  education: 'education',
  insurance: 'insurance',
  'personal care': 'personal care',
  travel: 'travel',
  investments: 'investments',
  investment: 'investments',
  savings: 'savings',
  emi: 'debt',
  loan: 'debt',
  taxes: 'taxes',
  tax: 'taxes',
  'other expense': 'other',
  other: 'other'
};

const ESSENTIAL_CANONICAL_CATEGORIES = new Set([
  'food',
  'housing',
  'utilities',
  'transport',
  'health',
  'education',
  'insurance',
  'debt',
  'taxes'
]);

const normalizeCategoryKey = (raw: string): string => {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  return CATEGORY_ALIAS_MAP[cleaned] || cleaned || 'other';
};

const isInternalTransfer = (tx: { category: string; description: string }): boolean => {
  const cat = tx.category.trim().toLowerCase();
  if (cat === 'transfer' || cat === 'internal transfer' || cat === 'self transfer') {
    return true;
  }
  return INTERNAL_TRANSFER_REGEX.test(tx.category) || INTERNAL_TRANSFER_REGEX.test(tx.description);
};

const isRefundIncome = (tx: { type: string; category: string; description: string }): boolean =>
  tx.type === 'income' && (REFUND_REGEX.test(tx.category) || REFUND_REGEX.test(tx.description));

export const classifyFinancialHealthScore = (score: number | null): FinancialHealthClassification => {
  if (score === null || !Number.isFinite(score)) return 'Insufficient Data';
  if (score >= 90) return 'Excellent';
  if (score >= 75) return 'Very Good';
  if (score >= 60) return 'Good';
  if (score >= 40) return 'Needs Improvement';
  return 'Financial Risk';
};

// ==========================================
// Pure Deterministic Calculation Engine
// ==========================================
interface NormalizedTx {
  type: 'income' | 'expense';
  amount: number;
  category: string;
  canonicalCategory: string;
  description: string;
  date: string;
  yearMonth: string;
  isRefund: boolean;
}

export const calculateFinancialHealthFromData = (
  input: FinancialHealthCalculationInput
): FinancialHealthResult => {
  const { year, month } = input;
  const savingsTargetPct = clamp(
    Number.isFinite(input.savingsTargetPct) ? Number(input.savingsTargetPct) : DEFAULT_SAVINGS_TARGET_PCT,
    5,
    80
  );
  const targetYM = formatYearMonth(year, month);
  const trailingMonths = listTrailingYearMonths(year, month, STABILITY_LOOKBACK_MONTHS);
  const trailingSet = new Set(trailingMonths);
  const priorMonths = trailingMonths.slice(0, -1).slice(-3); // up to 3 prior months
  const asOf = input.asOfDate instanceof Date && !Number.isNaN(input.asOfDate.getTime())
    ? input.asOfDate
    : new Date();

  let excludedInvalid = 0;
  let excludedDeleted = 0;
  let excludedInternalTransfers = 0;
  let excludedDuplicates = 0;
  let refundsNettedCount = 0;
  let refundsNettedAmount = 0;

  const seenFingerprints = new Set<string>();
  const validTxs: NormalizedTx[] = [];

  for (const raw of input.transactions || []) {
    if (!raw || typeof raw !== 'object') {
      excludedInvalid += 1;
      continue;
    }
    if (raw.deleted === true) {
      excludedDeleted += 1;
      continue;
    }
    const type = raw.type === 'income' || raw.type === 'expense' ? raw.type : null;
    const amount = Number(raw.amount);
    const date = String(raw.date || '').trim();
    if (!type || !Number.isFinite(amount) || amount <= 0 || !isValidDateStr(date)) {
      excludedInvalid += 1;
      continue;
    }

    const yearMonth = date.slice(0, 7);
    if (!trailingSet.has(yearMonth)) {
      continue;
    }

    const category = String(raw.category || (type === 'income' ? 'Income' : 'Other')).trim();
    const description = String(raw.description || '').trim();

    if (isInternalTransfer({ category, description })) {
      excludedInternalTransfers += 1;
      continue;
    }

    const fingerprint = `${type}|${round2(amount)}|${category.toLowerCase()}|${description.toLowerCase()}|${date}`;
    if (seenFingerprints.has(fingerprint)) {
      excludedDuplicates += 1;
      continue;
    }
    seenFingerprints.add(fingerprint);

    validTxs.push({
      type,
      amount: round2(amount),
      category,
      canonicalCategory: normalizeCategoryKey(category),
      description,
      date,
      yearMonth,
      isRefund: isRefundIncome({ type, category, description })
    });
  }

  // Group monthly totals across trailing window
  const monthlyStats = new Map<
    string,
    {
      income: number;
      grossExpense: number;
      refunds: number;
      incomeCount: number;
      expenseCount: number;
      essentialExpense: number;
      discretionaryExpense: number;
      categoryExpenses: Map<string, number>;
    }
  >();

  for (const ym of trailingMonths) {
    monthlyStats.set(ym, {
      income: 0,
      grossExpense: 0,
      refunds: 0,
      incomeCount: 0,
      expenseCount: 0,
      essentialExpense: 0,
      discretionaryExpense: 0,
      categoryExpenses: new Map()
    });
  }

  for (const tx of validTxs) {
    const bucket = monthlyStats.get(tx.yearMonth);
    if (!bucket) continue;

    if (tx.type === 'income') {
      if (tx.isRefund) {
        bucket.refunds = round2(bucket.refunds + tx.amount);
        if (tx.yearMonth === targetYM) {
          refundsNettedCount += 1;
          refundsNettedAmount = round2(refundsNettedAmount + tx.amount);
        }
      } else {
        bucket.income = round2(bucket.income + tx.amount);
        bucket.incomeCount += 1;
      }
    } else {
      bucket.grossExpense = round2(bucket.grossExpense + tx.amount);
      bucket.expenseCount += 1;
      if (ESSENTIAL_CANONICAL_CATEGORIES.has(tx.canonicalCategory)) {
        bucket.essentialExpense = round2(bucket.essentialExpense + tx.amount);
      } else {
        bucket.discretionaryExpense = round2(bucket.discretionaryExpense + tx.amount);
      }
      const prevCat = bucket.categoryExpenses.get(tx.canonicalCategory) || 0;
      bucket.categoryExpenses.set(tx.canonicalCategory, round2(prevCat + tx.amount));
    }
  }

  const current = monthlyStats.get(targetYM)!;
  const actualIncome = round2(current.income);
  const actualExpenses = round2(Math.max(0, current.grossExpense - current.refunds));
  const actualSavings = round2(actualIncome - actualExpenses);
  const savingsRatePct = actualIncome > 0 ? round2((actualSavings / actualIncome) * 100) : null;

  // Count distinct active months in trailing window for stability
  const activeMonths = trailingMonths
    .map((ym) => {
      const m = monthlyStats.get(ym)!;
      const netExp = round2(Math.max(0, m.grossExpense - m.refunds));
      return { ym, income: m.income, expenses: netExp, savings: round2(m.income - netExp), hasActivity: m.incomeCount > 0 || m.expenseCount > 0 };
    })
    .filter((m) => m.hasActivity);

  const missingInformation: string[] = [];
  if (actualIncome <= 0) {
    missingInformation.push(`Recorded actual income for ${targetYM}`);
  }
  if (current.expenseCount === 0) {
    missingInformation.push(`Recorded actual expenses for ${targetYM}`);
  }

  const hasCoreData = actualIncome > 0 && current.expenseCount > 0;

  // ------------------------------------------
  // Component 1: Savings Rate (30 pts)
  // ------------------------------------------
  let savingsComponent: ComponentScoreResult;
  if (!hasCoreData || savingsRatePct === null) {
    savingsComponent = {
      key: 'savingsRate',
      label: 'Savings Rate',
      score: null,
      maxPoints: 30,
      available: false,
      status: 'unavailable',
      reason: 'Requires recorded actual income and actual expenses for the selected month.',
      metrics: { actualSavings, savingsRatePct, targetPct: savingsTargetPct }
    };
  } else {
    const score =
      savingsRatePct <= 0
        ? 0
        : clamp(round2((savingsRatePct / savingsTargetPct) * 30), 0, 30);
    savingsComponent = {
      key: 'savingsRate',
      label: 'Savings Rate',
      score,
      maxPoints: 30,
      available: true,
      status: 'available',
      metrics: {
        actualIncome,
        actualExpenses,
        actualSavings,
        savingsRatePct,
        targetPct: savingsTargetPct,
        targetAchievementPct: round2(clamp((savingsRatePct / savingsTargetPct) * 100, 0, 100))
      }
    };
  }

  // ------------------------------------------
  // Component 2: Expense Management (25 pts)
  // Focuses on spending composition + spike control to avoid double-counting savings rate
  // ------------------------------------------
  let expenseComponent: ComponentScoreResult;
  if (!hasCoreData) {
    expenseComponent = {
      key: 'expenseManagement',
      label: 'Expense Management',
      score: null,
      maxPoints: 25,
      available: false,
      status: 'unavailable',
      reason: 'Requires recorded actual income and actual expenses for the selected month.',
      metrics: { actualExpenses }
    };
  } else {
    const refundScale = current.grossExpense > 0 ? actualExpenses / current.grossExpense : 1;
    const netEssential = round2(current.essentialExpense * refundScale);
    const netDiscretionary = round2(current.discretionaryExpense * refundScale);
    const essentialRatioPct = round2((netEssential / actualIncome) * 100);
    const discretionaryRatioPct = round2((netDiscretionary / actualIncome) * 100);

    // 2a. Discretionary spending ratio (15 pts)
    let discretionaryScore = 15;
    if (discretionaryRatioPct > 70) discretionaryScore = 0;
    else if (discretionaryRatioPct > 50) discretionaryScore = 7.5 * (1 - (discretionaryRatioPct - 50) / 20);
    else if (discretionaryRatioPct > 30) discretionaryScore = 15 - 7.5 * ((discretionaryRatioPct - 30) / 20);

    // 2b. Essential spending sustainability (5 pts — does NOT penalize essentials ≤ 60%)
    let essentialScore = 5;
    if (essentialRatioPct > 90) essentialScore = 0;
    else if (essentialRatioPct > 60) essentialScore = 5 * (1 - (essentialRatioPct - 60) / 30);

    // 2c. Expense spike control vs prior 3 months average (5 pts)
    const priorWithExpenses = priorMonths
      .map((ym) => {
        const m = monthlyStats.get(ym)!;
        return round2(Math.max(0, m.grossExpense - m.refunds));
      })
      .filter((v) => v > 0);

    let spikeScore = 3.5; // Neutral baseline when no prior month history exists
    let hasHistoricalBaseline = false;
    let expenseChangeVsBaselinePct: number | null = null;
    if (priorWithExpenses.length > 0) {
      hasHistoricalBaseline = true;
      const baselineAvg = priorWithExpenses.reduce((s, v) => s + v, 0) / priorWithExpenses.length;
      if (baselineAvg > 0) {
        const ratio = actualExpenses / baselineAvg;
        expenseChangeVsBaselinePct = round2((ratio - 1) * 100);
        if (ratio <= 1.1) spikeScore = 5;
        else if (ratio >= 1.5) spikeScore = 0;
        else spikeScore = 5 * (1 - (ratio - 1.1) / 0.4);
      }
    }

    const totalExpenseScore = clamp(round2(discretionaryScore + essentialScore + spikeScore), 0, 25);
    expenseComponent = {
      key: 'expenseManagement',
      label: 'Expense Management',
      score: totalExpenseScore,
      maxPoints: 25,
      available: true,
      status: 'available',
      metrics: {
        expenseToIncomePct: round2((actualExpenses / actualIncome) * 100),
        essentialExpenses: netEssential,
        discretionaryExpenses: netDiscretionary,
        essentialRatioPct,
        discretionaryRatioPct,
        discretionaryScore: round2(discretionaryScore),
        essentialScore: round2(essentialScore),
        spikeControlScore: round2(spikeScore),
        hasHistoricalBaseline,
        expenseChangeVsBaselinePct
      }
    };
  }

  // ------------------------------------------
  // Component 3: Budget Discipline (20 pts)
  // ------------------------------------------
  const configuredCategories = (input.budget?.categories || []).filter(
    (c) => c && typeof c.name === 'string' && c.name.trim() && Number.isFinite(Number(c.budget)) && Number(c.budget) > 0
  );

  let budgetUtilizationPct: number | null = null;
  let budgetComponent: ComponentScoreResult;

  if (configuredCategories.length === 0) {
    missingInformation.push(`Monthly category budgets for ${targetYM}`);
    budgetComponent = {
      key: 'budgetDiscipline',
      label: 'Budget Discipline',
      score: null,
      maxPoints: 20,
      available: false,
      status: 'unavailable',
      reason: 'No monthly category budgets configured for the selected month.',
      metrics: { configuredCategoriesCount: 0, totalBudgeted: 0, exceededCategories: [] }
    };
  } else {
    let totalBudgeted = 0;
    let totalSpentInBudgeted = 0;
    let weightedAdherenceSum = 0;
    const exceededCategories: Array<{ name: string; budget: number; actualSpent: number; utilizationPct: number }> = [];
    const categoryDetails: Array<{ name: string; budget: number; actualSpent: number; utilizationPct: number; adherencePct: number }> = [];

    for (const cat of configuredCategories) {
      const limit = round2(Number(cat.budget));
      const canonical = normalizeCategoryKey(cat.name || '');
      const spent = round2(current.categoryExpenses.get(canonical) || 0);
      const utilPct = round2((spent / limit) * 100);

      let adherence = 1;
      if (utilPct <= 90) {
        adherence = 1;
      } else if (utilPct <= 100) {
        adherence = 1 - ((utilPct - 90) / 10) * 0.15;
      } else if (utilPct <= 125) {
        adherence = 0.85 - ((utilPct - 100) / 25) * 0.5;
      } else {
        adherence = Math.max(0, 0.35 - ((utilPct - 125) / 75) * 0.35);
      }

      totalBudgeted = round2(totalBudgeted + limit);
      totalSpentInBudgeted = round2(totalSpentInBudgeted + spent);
      weightedAdherenceSum += adherence * limit;

      categoryDetails.push({
        name: String(cat.name).trim(),
        budget: limit,
        actualSpent: spent,
        utilizationPct: utilPct,
        adherencePct: round2(adherence * 100)
      });

      if (spent > limit) {
        exceededCategories.push({
          name: String(cat.name).trim(),
          budget: limit,
          actualSpent: spent,
          utilizationPct: utilPct
        });
      }
    }

    budgetUtilizationPct = totalBudgeted > 0 ? round2((totalSpentInBudgeted / totalBudgeted) * 100) : null;
    const budgetScore =
      totalBudgeted > 0
        ? clamp(round2((weightedAdherenceSum / totalBudgeted) * 20), 0, 20)
        : 0;

    budgetComponent = {
      key: 'budgetDiscipline',
      label: 'Budget Discipline',
      score: budgetScore,
      maxPoints: 20,
      available: true,
      status: 'available',
      metrics: {
        configuredCategoriesCount: configuredCategories.length,
        totalBudgeted,
        totalActualSpentInBudgeted: totalSpentInBudgeted,
        budgetUtilizationPct,
        exceededCount: exceededCategories.length,
        exceededCategories,
        categories: categoryDetails
      }
    };
  }

  // ------------------------------------------
  // Component 4: Financial Goal Progress (15 pts)
  // ------------------------------------------
  const seenGoals = new Set<string>();
  const validGoals: Array<{ name: string; targetAmount: number; currentAmount: number; targetDate: string; createdAt?: Date }> = [];

  for (const g of input.goals || []) {
    if (!g || typeof g !== 'object') continue;
    const target = Number(g.targetAmount);
    const cur = Math.max(0, Number.isFinite(Number(g.currentAmount)) ? Number(g.currentAmount) : 0);
    if (!Number.isFinite(target) || target <= 0) continue;
    const name = String(g.name || 'Goal').trim();
    const targetDate = String(g.targetDate || '').trim();
    const key = `${name.toLowerCase()}|${round2(target)}|${targetDate}`;
    if (seenGoals.has(key)) continue;
    seenGoals.add(key);

    let createdAt: Date | undefined;
    if (g.createdAt) {
      const parsed = new Date(g.createdAt);
      if (!Number.isNaN(parsed.getTime())) createdAt = parsed;
    }

    validGoals.push({ name, targetAmount: round2(target), currentAmount: round2(cur), targetDate, createdAt });
  }

  let goalProgressPct: number | null = null;
  let goalComponent: ComponentScoreResult;

  if (validGoals.length === 0) {
    missingInformation.push('Financial savings goals');
    goalComponent = {
      key: 'goalProgress',
      label: 'Financial Goal Progress',
      score: null,
      maxPoints: 15,
      available: false,
      status: 'unavailable',
      reason: 'No financial goals have been created yet.',
      metrics: { totalGoals: 0, completedGoals: 0, overallProgressPct: null }
    };
  } else {
    let totalTarget = 0;
    let totalSavedCapped = 0;
    let weightedGoalScore = 0;
    let completedGoals = 0;
    let overdueGoals = 0;

    for (const g of validGoals) {
      const progressRatio = clamp(g.currentAmount / g.targetAmount, 0, 1);
      if (g.currentAmount >= g.targetAmount) completedGoals += 1;

      let pacingMultiplier = 1;
      if (progressRatio < 1 && g.targetDate && isValidDateStr(g.targetDate)) {
        const [ty, tm, td] = g.targetDate.split('-').map(Number);
        const deadline = new Date(ty, tm - 1, td);
        if (asOf.getTime() > deadline.getTime()) {
          overdueGoals += 1;
          pacingMultiplier = 0.5;
        } else if (g.createdAt && deadline.getTime() > g.createdAt.getTime()) {
          const totalDuration = deadline.getTime() - g.createdAt.getTime();
          const elapsed = clamp(asOf.getTime() - g.createdAt.getTime(), 0, totalDuration);
          const expectedRatio = elapsed / totalDuration;
          const gap = expectedRatio - progressRatio;
          if (gap > 0.1) {
            pacingMultiplier = Math.max(0.5, 1 - (gap - 0.1));
          }
        }
      }

      totalTarget = round2(totalTarget + g.targetAmount);
      totalSavedCapped = round2(totalSavedCapped + Math.min(g.currentAmount, g.targetAmount));
      weightedGoalScore += progressRatio * pacingMultiplier * g.targetAmount;
    }

    goalProgressPct = totalTarget > 0 ? round2((totalSavedCapped / totalTarget) * 100) : null;
    const goalScore =
      totalTarget > 0
        ? clamp(round2((weightedGoalScore / totalTarget) * 15), 0, 15)
        : 0;

    goalComponent = {
      key: 'goalProgress',
      label: 'Financial Goal Progress',
      score: goalScore,
      maxPoints: 15,
      available: true,
      status: 'available',
      metrics: {
        totalGoals: validGoals.length,
        completedGoals,
        overdueGoals,
        totalTargetAmount: totalTarget,
        totalSavedTowardTargets: totalSavedCapped,
        overallProgressPct: goalProgressPct
      }
    };
  }

  // ------------------------------------------
  // Component 5: Financial Stability (10 pts)
  // ------------------------------------------
  let stabilityComponent: ComponentScoreResult;
  if (activeMonths.length < MIN_STABILITY_MONTHS) {
    missingInformation.push(`At least ${MIN_STABILITY_MONTHS} months of transaction history`);
    stabilityComponent = {
      key: 'financialStability',
      label: 'Financial Stability',
      score: null,
      maxPoints: 10,
      available: false,
      status: 'unavailable',
      reason: `Requires at least ${MIN_STABILITY_MONTHS} months of recorded transactions (${activeMonths.length} found).`,
      metrics: {
        observedMonths: activeMonths.length,
        requiredMonths: MIN_STABILITY_MONTHS
      }
    };
  } else {
    const incomeSeries = activeMonths.map((m) => m.income).filter((v) => v > 0);
    const expenseSeries = activeMonths.map((m) => m.expenses).filter((v) => v > 0);

    let incomeConsistencyScore = 0;
    let incomeCv: number | null = null;
    if (incomeSeries.length >= 2) {
      const meanInc = incomeSeries.reduce((s, v) => s + v, 0) / incomeSeries.length;
      incomeCv = meanInc > 0 ? round2(computeStdDev(incomeSeries) / meanInc) : null;
      if (incomeCv !== null) {
        if (incomeCv <= 0.15) incomeConsistencyScore = 4;
        else if (incomeCv >= 0.6) incomeConsistencyScore = 0;
        else incomeConsistencyScore = 4 * (1 - (incomeCv - 0.15) / 0.45);
      }
    }

    let expenseVolatilityScore = 0;
    let expenseCv: number | null = null;
    if (expenseSeries.length >= 2) {
      const meanExp = expenseSeries.reduce((s, v) => s + v, 0) / expenseSeries.length;
      expenseCv = meanExp > 0 ? round2(computeStdDev(expenseSeries) / meanExp) : null;
      if (expenseCv !== null) {
        if (expenseCv <= 0.2) expenseVolatilityScore = 3;
        else if (expenseCv >= 0.7) expenseVolatilityScore = 0;
        else expenseVolatilityScore = 3 * (1 - (expenseCv - 0.2) / 0.5);
      }
    }

    const positiveSavingsMonths = activeMonths.filter((m) => m.savings > 0).length;
    const recurringSavingsScore = (positiveSavingsMonths / activeMonths.length) * 3;

    const totalStabilityScore = clamp(
      round2(incomeConsistencyScore + expenseVolatilityScore + recurringSavingsScore),
      0,
      10
    );

    stabilityComponent = {
      key: 'financialStability',
      label: 'Financial Stability',
      score: totalStabilityScore,
      maxPoints: 10,
      available: true,
      status: 'available',
      metrics: {
        observedMonths: activeMonths.length,
        positiveSavingsMonths,
        incomeCoefficientOfVariation: incomeCv,
        expenseCoefficientOfVariation: expenseCv,
        incomeConsistencyScore: round2(incomeConsistencyScore),
        expenseVolatilityScore: round2(expenseVolatilityScore),
        recurringSavingsScore: round2(recurringSavingsScore)
      }
    };
  }

  // ------------------------------------------
  // Aggregate Final Score & Completeness
  // ------------------------------------------
  const components = {
    savingsRate: savingsComponent,
    expenseManagement: expenseComponent,
    budgetDiscipline: budgetComponent,
    goalProgress: goalComponent,
    financialStability: stabilityComponent
  };

  const allList = Object.values(components);
  const availableList = allList.filter((c) => c.available && c.score !== null);
  const totalPossibleWeight = 100;
  const availableWeight = availableList.reduce((sum, c) => sum + c.maxPoints, 0);
  const dataCoveragePct = round2((availableWeight / totalPossibleWeight) * 100);

  let finalScore: number | null = null;
  let rawScore: number | null = null;
  let dataCompleteness: DataCompletenessStatus = 'insufficient_data';

  if (hasCoreData && availableWeight > 0) {
    rawScore = round2(availableList.reduce((sum, c) => sum + (c.score || 0), 0));
    finalScore = clamp(Math.round((rawScore / availableWeight) * 100), 0, 100);
    dataCompleteness = availableWeight === totalPossibleWeight ? 'complete' : 'provisional';
  }

  return {
    disclaimer:
      'Internal financial wellness indicator calculated from your recorded MR Kanaku data. Not an official credit score or CIBIL score.',
    formulaVersion: FORMULA_VERSION,
    period: {
      year,
      month,
      yearMonth: targetYM,
      savingsTargetPct
    },
    score: finalScore,
    rawScore,
    availableWeight,
    totalPossibleWeight,
    dataCoveragePct,
    isProvisional: dataCompleteness === 'provisional',
    classification: classifyFinancialHealthScore(finalScore),
    dataCompleteness,
    missingInformation,
    summary: {
      actualIncome,
      actualExpenses,
      actualSavings,
      savingsRatePct,
      budgetUtilizationPct,
      goalProgressPct,
      transactionCount: current.incomeCount + current.expenseCount,
      incomeTransactionCount: current.incomeCount,
      expenseTransactionCount: current.expenseCount,
      historyMonthsObserved: activeMonths.length
    },
    dataQuality: {
      excludedInvalid,
      excludedDeleted,
      excludedInternalTransfers,
      excludedDuplicates,
      refundsNettedCount,
      refundsNettedAmount
    },
    components,
    calculatedAt: asOf.toISOString()
  };
};

// ==========================================
// MongoDB-Backed User Financial Health Loader
// ==========================================
export const resolveYearMonthParams = (
  monthRaw?: unknown,
  yearRaw?: unknown,
  savingsTargetRaw?: unknown
): { year: number; month: number; savingsTargetPct: number } => {
  const now = new Date();
  const month = monthRaw !== undefined && monthRaw !== '' ? Number(monthRaw) : now.getMonth() + 1;
  const year = yearRaw !== undefined && yearRaw !== '' ? Number(yearRaw) : now.getFullYear();

  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new FinancialHealthValidationError('Month must be an integer between 1 and 12.', 400);
  }
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new FinancialHealthValidationError('Year must be an integer between 2000 and 2100.', 400);
  }

  let savingsTargetPct = DEFAULT_SAVINGS_TARGET_PCT;
  if (savingsTargetRaw !== undefined && savingsTargetRaw !== '') {
    const parsedTarget = Number(savingsTargetRaw);
    if (!Number.isFinite(parsedTarget) || parsedTarget < 5 || parsedTarget > 80) {
      throw new FinancialHealthValidationError('savingsTarget must be a number between 5 and 80.', 400);
    }
    savingsTargetPct = round2(parsedTarget);
  }

  return { year, month, savingsTargetPct };
};

export const getFinancialHealthForUser = async (
  userId: string,
  options: { year: number; month: number; savingsTargetPct?: number }
): Promise<FinancialHealthResult> => {
  const uid = String(userId || '').trim().toLowerCase();
  if (!uid) {
    throw new FinancialHealthValidationError('Authenticated user identifier is required.', 401);
  }

  const trailingMonths = listTrailingYearMonths(options.year, options.month, STABILITY_LOOKBACK_MONTHS);
  const startDate = `${trailingMonths[0]}-01`;
  const lastDay = new Date(options.year, options.month, 0).getDate();
  const endDate = `${formatYearMonth(options.year, options.month)}-${pad2(lastDay)}`;
  const targetYM = formatYearMonth(options.year, options.month);

  // Scoped strictly to authenticated userId — zero cross-user data possible
  const [transactions, budget, goals] = await Promise.all([
    Transaction.find({
      userId: uid,
      date: { $gte: startDate, $lte: endDate }
    })
      .select('type amount category description date')
      .lean(),
    Budget.findOne({ userId: uid, yearMonth: targetYM })
      .select('yearMonth monthlyIncome categories')
      .lean(),
    Goal.find({ userId: uid })
      .select('name category targetAmount currentAmount targetDate createdAt')
      .lean()
  ]);

  return calculateFinancialHealthFromData({
    year: options.year,
    month: options.month,
    savingsTargetPct: options.savingsTargetPct,
    transactions,
    budget: budget
      ? {
          yearMonth: budget.yearMonth,
          monthlyIncome: budget.monthlyIncome,
          categories: budget.categories
        }
      : null,
    goals
  });
};


// ==========================================
// Deterministic Rule-Based Insights & Explanations
// (Zero Gemini AI — strictly backed by available data)
// ==========================================
export interface HealthInsightItem {
  id: string;
  severity: 'positive' | 'warning' | 'risk' | 'info';
  title: string;
  detail: string;
  category: string;
}

export interface PreviousMonthComparison {
  yearMonth: string;
  score: number | null;
  classification: FinancialHealthClassification;
  delta: number | null;
  comparable: boolean;
  formulaVersion: string;
  source: 'reconstructed';
  note: string;
}

export interface FinancialHealthHistoryPoint {
  year: number;
  month: number;
  yearMonth: string;
  score: number | null;
  classification: FinancialHealthClassification;
  dataCompleteness: DataCompletenessStatus;
  dataCoveragePct: number;
  isProvisional: boolean;
  actualIncome: number;
  actualExpenses: number;
  actualSavings: number;
  formulaVersion: string;
  source: 'reconstructed';
}

export interface FinancialHealthHistoryResult {
  formulaVersion: string;
  period: { year: number; month: number; yearMonth: string; months: number; savingsTargetPct: number };
  trend: 'improving' | 'declining' | 'stable' | 'insufficient_data';
  trendDelta: number | null;
  comparableMonthsCount: number;
  previousMonth: PreviousMonthComparison;
  methodologyNote: string;
  points: FinancialHealthHistoryPoint[];
  calculatedAt: string;
}

export const buildComponentExplanations = (result: FinancialHealthResult) => {
  const { savingsRate, expenseManagement, budgetDiscipline, goalProgress, financialStability } = result.components;

  const srMetrics = savingsRate.metrics as any;
  const emMetrics = expenseManagement.metrics as any;
  const bdMetrics = budgetDiscipline.metrics as any;
  const gpMetrics = goalProgress.metrics as any;
  const fsMetrics = financialStability.metrics as any;

  return {
    savingsRate: {
      explanation: savingsRate.available
        ? `Measures actual savings (${srMetrics.savingsRatePct}%) against your ${srMetrics.targetPct}% target.`
        : 'Requires recorded actual income and actual expenses for the selected month.',
      improvement: !savingsRate.available
        ? 'Record both income and expense transactions for this month.'
        : Number(srMetrics.savingsRatePct) < 0
          ? 'Expenses exceed income. Reduce discretionary spending immediately to restore positive savings.'
          : Number(srMetrics.savingsRatePct) < Number(srMetrics.targetPct)
            ? `Increase monthly savings toward the ${srMetrics.targetPct}% target to earn full points.`
            : 'Savings target achieved. Keep maintaining consistent monthly surpluses.'
    },
    expenseManagement: {
      explanation: expenseManagement.available
        ? `Evaluates discretionary spending (${emMetrics.discretionaryRatioPct}% of income), essential sustainability (${emMetrics.essentialRatioPct}%), and spending spikes vs trailing 3-month average.`
        : 'Requires recorded actual income and actual expenses for the selected month.',
      improvement: !expenseManagement.available
        ? 'Record income and categorized expense transactions to unlock spending analysis.'
        : Number(emMetrics.discretionaryRatioPct) > 30
          ? 'Discretionary spending is above 30% of income. Trim non-essential categories such as shopping or entertainment.'
          : Number(emMetrics.expenseChangeVsBaselinePct) > 10
            ? `Total expenses are ${emMetrics.expenseChangeVsBaselinePct}% above your recent 3-month average. Review one-time purchases.`
            : 'Spending mix is balanced between essential and discretionary categories.'
    },
    budgetDiscipline: {
      explanation: budgetDiscipline.available
        ? `Weighted adherence across ${bdMetrics.configuredCategoriesCount} configured category budget(s) using actual recorded expenses (planned amounts excluded).`
        : 'No monthly category budgets configured for this period.',
      improvement: !budgetDiscipline.available
        ? 'Create monthly category budgets in Budget Planner to track spending discipline.'
        : Number(bdMetrics.exceededCount) > 0
          ? `${bdMetrics.exceededCount} category budget(s) exceeded: ${(bdMetrics.exceededCategories || []).map((c: any) => c.name).join(', ')}.`
          : 'All configured category budgets are within limit.'
    },
    goalProgress: {
      explanation: goalProgress.available
        ? `Progress weighted across ${gpMetrics.totalGoals} active goal(s) with deadline pacing checks (${gpMetrics.overallProgressPct}% overall progress).`
        : 'No financial goals have been created yet.',
      improvement: !goalProgress.available
        ? 'Add savings goals in the Goals module (optional — missing goals do not penalize your score).'
        : Number(gpMetrics.overdueGoals) > 0
          ? `${gpMetrics.overdueGoals} goal(s) are past their target date. Adjust target dates or increase monthly contributions.`
          : Number(gpMetrics.completedGoals) === Number(gpMetrics.totalGoals)
            ? 'All tracked financial goals are completed.'
            : 'Continue regular contributions to stay ahead of goal deadlines.'
    },
    financialStability: {
      explanation: financialStability.available
        ? `Analyzes income consistency (CV: ${fsMetrics.incomeCoefficientOfVariation ?? 'N/A'}), expense volatility (CV: ${fsMetrics.expenseCoefficientOfVariation ?? 'N/A'}), and positive-savings frequency across ${fsMetrics.observedMonths} month(s).`
        : `Requires at least ${MIN_STABILITY_MONTHS} distinct months of recorded transactions (${fsMetrics.observedMonths || 0} found).`,
      improvement: !financialStability.available
        ? 'Keep recording income and expenses consistently across multiple months.'
        : Number(fsMetrics.positiveSavingsMonths) < Number(fsMetrics.observedMonths)
          ? 'Aim to end every month with positive net savings to strengthen stability.'
          : 'Strong multi-month financial consistency.'
    }
  };
};

export const buildRuleBasedInsights = (
  result: FinancialHealthResult,
  previousMonth?: PreviousMonthComparison | null
): { strengths: HealthInsightItem[]; improvements: HealthInsightItem[] } => {
  const strengths: HealthInsightItem[] = [];
  const improvements: HealthInsightItem[] = [];

  const { actualIncome, actualExpenses, actualSavings, savingsRatePct } = result.summary;
  const { savingsRate, expenseManagement, budgetDiscipline, goalProgress, financialStability } = result.components;

  if (result.dataCompleteness === 'insufficient_data') {
    improvements.push({
      id: 'insufficient_core_data',
      severity: 'info',
      category: 'completeness',
      title: 'Insufficient Financial Data',
      detail: `Missing: ${result.missingInformation.join('; ')}. Record both actual income and expenses for ${result.period.yearMonth} to generate a reliable score.`
    });
    return { strengths, improvements };
  }

  // Savings rules
  if (actualSavings < 0) {
    improvements.push({
      id: 'negative_savings',
      severity: 'risk',
      category: 'savings',
      title: 'Expenses Exceed Income',
      detail: `You recorded a deficit of ₹${Math.abs(actualSavings).toLocaleString('en-IN')} (${actualExpenses.toLocaleString('en-IN')} spent vs ₹${actualIncome.toLocaleString('en-IN')} earned).`
    });
  } else if (savingsRatePct !== null && savingsRatePct >= result.period.savingsTargetPct) {
    strengths.push({
      id: 'savings_target_met',
      severity: 'positive',
      category: 'savings',
      title: 'Savings Target Achieved',
      detail: `Actual savings rate is ${savingsRatePct}%, meeting or exceeding your ${result.period.savingsTargetPct}% target.`
    });
  } else if (savingsRate.available && savingsRatePct !== null) {
    improvements.push({
      id: 'savings_below_target',
      severity: 'warning',
      category: 'savings',
      title: 'Savings Rate Below Target',
      detail: `Actual savings rate is ${savingsRatePct}%, below your ${result.period.savingsTargetPct}% goal.`
    });
  }

  // Expense management rules
  const emMetrics = expenseManagement.metrics as any;
  if (expenseManagement.available) {
    if (Number(emMetrics.discretionaryRatioPct) <= 30) {
      strengths.push({
        id: 'discretionary_controlled',
        severity: 'positive',
        category: 'expenses',
        title: 'Balanced Discretionary Spending',
        detail: `Discretionary expenses account for ${emMetrics.discretionaryRatioPct}% of actual income (within the 30% guideline).`
      });
    } else {
      improvements.push({
        id: 'discretionary_high',
        severity: 'warning',
        category: 'expenses',
        title: 'High Discretionary Spending',
        detail: `Discretionary spending reached ${emMetrics.discretionaryRatioPct}% of income, above the 30% guideline.`
      });
    }

    if (emMetrics.hasHistoricalBaseline && Number(emMetrics.expenseChangeVsBaselinePct) > 10) {
      improvements.push({
        id: 'expense_spike',
        severity: 'warning',
        category: 'expenses',
        title: 'Unusual Monthly Spending Increase',
        detail: `Monthly expenses are ${emMetrics.expenseChangeVsBaselinePct}% higher than your trailing 3-month average.`
      });
    }
  }

  // Budget discipline rules
  const bdMetrics = budgetDiscipline.metrics as any;
  if (!budgetDiscipline.available) {
    improvements.push({
      id: 'missing_budget',
      severity: 'info',
      category: 'budget',
      title: 'No Monthly Category Budgets Configured',
      detail: `Set budgets for ${result.period.yearMonth} to unlock the 20-point Budget Discipline component.`
    });
  } else if (Number(bdMetrics.exceededCount) > 0) {
    const names = (bdMetrics.exceededCategories || []).map((c: any) => `${c.name} (${c.utilizationPct}%)`).join(', ');
    improvements.push({
      id: 'budget_exceeded',
      severity: 'warning',
      category: 'budget',
      title: `${bdMetrics.exceededCount} Category Budget${bdMetrics.exceededCount === 1 ? '' : 's'} Exceeded`,
      detail: `Over budget in: ${names}.`
    });
  } else {
    strengths.push({
      id: 'budget_adherence',
      severity: 'positive',
      category: 'budget',
      title: 'Within All Configured Budgets',
      detail: `Budget utilization is ${bdMetrics.budgetUtilizationPct}% with zero exceeded categories.`
    });
  }

  // Goal progress rules
  const gpMetrics = goalProgress.metrics as any;
  if (goalProgress.available) {
    if (Number(gpMetrics.completedGoals) > 0) {
      strengths.push({
        id: 'goals_completed',
        severity: 'positive',
        category: 'goals',
        title: `${gpMetrics.completedGoals} Goal${gpMetrics.completedGoals === 1 ? '' : 's'} Completed`,
        detail: `Overall goal progress stands at ${gpMetrics.overallProgressPct}% across ${gpMetrics.totalGoals} goal(s).`
      });
    }
    if (Number(gpMetrics.overdueGoals) > 0) {
      improvements.push({
        id: 'goals_overdue',
        severity: 'warning',
        category: 'goals',
        title: `${gpMetrics.overdueGoals} Goal${gpMetrics.overdueGoals === 1 ? '' : 's'} Behind Schedule`,
        detail: 'One or more incomplete goals have passed their target date.'
      });
    }
  }

  // Stability rules
  const fsMetrics = financialStability.metrics as any;
  if (!financialStability.available) {
    improvements.push({
      id: 'insufficient_history',
      severity: 'info',
      category: 'stability',
      title: 'Insufficient Historical Data',
      detail: `Only ${fsMetrics.observedMonths || 0} active month(s) recorded; at least ${MIN_STABILITY_MONTHS} months are required for Financial Stability scoring.`
    });
  } else if (Number(fsMetrics.positiveSavingsMonths) === Number(fsMetrics.observedMonths)) {
    strengths.push({
      id: 'consistent_savings',
      severity: 'positive',
      category: 'stability',
      title: 'Consistent Positive Savings',
      detail: `Recorded positive net savings in all ${fsMetrics.observedMonths} observed months.`
    });
  }

  // Previous month comparison insight
  if (previousMonth?.comparable && previousMonth.delta !== null) {
    if (previousMonth.delta > 0) {
      strengths.push({
        id: 'score_improved',
        severity: 'positive',
        category: 'trend',
        title: 'Score Improved vs Previous Month',
        detail: `Up by +${previousMonth.delta} points compared to ${previousMonth.yearMonth} (reconstructed from prior-month transactions & budgets).`
      });
    } else if (previousMonth.delta < 0) {
      improvements.push({
        id: 'score_declined',
        severity: 'warning',
        category: 'trend',
        title: 'Score Declined vs Previous Month',
        detail: `Down by ${previousMonth.delta} points compared to ${previousMonth.yearMonth} (reconstructed from prior-month transactions & budgets).`
      });
    }
  }

  return { strengths, improvements };
};

export const resolveHistoryMonthsParam = (monthsRaw?: unknown): 3 | 6 | 12 => {
  if (monthsRaw === undefined || monthsRaw === '') return 6;
  const n = Number(monthsRaw);
  if (n === 3 || n === 6 || n === 12) return n;
  throw new FinancialHealthValidationError('months parameter must be 3, 6, or 12.', 400);
};

/**
 * Pure deterministic historical reconstruction across 3, 6, or 12 months.
 * NEVER substitutes current Goal snapshots for past historical periods.
 */
export const calculateFinancialHealthHistoryFromData = (params: {
  year: number;
  month: number;
  months: 3 | 6 | 12;
  savingsTargetPct?: number;
  transactions: HealthTransactionInput[];
  budgetsByMonth: Record<string, HealthBudgetInput | null>;
  asOfDate?: Date;
}): FinancialHealthHistoryResult => {
  const { year, month, months, transactions, budgetsByMonth, savingsTargetPct } = params;
  const asOf = params.asOfDate || new Date();
  const ymList = listTrailingYearMonths(year, month, months);

  const points: FinancialHealthHistoryPoint[] = ymList.map((ym) => {
    const [y, m] = ym.split('-').map(Number);
    // Goals are intentionally excluded from historical reconstruction so current
    // goal balances never fabricate past performance.
    const r = calculateFinancialHealthFromData({
      year: y,
      month: m,
      savingsTargetPct,
      transactions,
      budget: budgetsByMonth[ym] || null,
      goals: [],
      asOfDate: asOf
    });

    return {
      year: y,
      month: m,
      yearMonth: ym,
      score: r.score,
      classification: r.classification,
      dataCompleteness: r.dataCompleteness,
      dataCoveragePct: r.dataCoveragePct,
      isProvisional: r.isProvisional,
      actualIncome: r.summary.actualIncome,
      actualExpenses: r.summary.actualExpenses,
      actualSavings: r.summary.actualSavings,
      formulaVersion: r.formulaVersion,
      source: 'reconstructed'
    };
  });

  const comparablePoints = points.filter(
    (p) => p.score !== null && p.formulaVersion === FORMULA_VERSION
  );

  let trend: 'improving' | 'declining' | 'stable' | 'insufficient_data' = 'insufficient_data';
  let trendDelta: number | null = null;
  if (comparablePoints.length >= 2) {
    const first = comparablePoints[0].score!;
    const last = comparablePoints[comparablePoints.length - 1].score!;
    trendDelta = last - first;
    if (trendDelta >= 3) trend = 'improving';
    else if (trendDelta <= -3) trend = 'declining';
    else trend = 'stable';
  }

  const currentPoint = points[points.length - 1];
  const prevPoint = points.length >= 2 ? points[points.length - 2] : null;
  const comparablePrev = Boolean(
    currentPoint &&
      prevPoint &&
      currentPoint.score !== null &&
      prevPoint.score !== null &&
      currentPoint.formulaVersion === prevPoint.formulaVersion
  );

  const previousMonth: PreviousMonthComparison = {
    yearMonth: prevPoint ? prevPoint.yearMonth : '',
    score: prevPoint ? prevPoint.score : null,
    classification: prevPoint ? prevPoint.classification : 'Insufficient Data',
    delta:
      comparablePrev && currentPoint && prevPoint && currentPoint.score !== null && prevPoint.score !== null
        ? currentPoint.score - prevPoint.score
        : null,
    comparable: comparablePrev,
    formulaVersion: FORMULA_VERSION,
    source: 'reconstructed',
    note: 'Reconstructed from each month’s recorded transactions and configured budgets. Current goal balances are excluded from historical comparisons.'
  };

  return {
    formulaVersion: FORMULA_VERSION,
    period: {
      year,
      month,
      yearMonth: formatYearMonth(year, month),
      months,
      savingsTargetPct: clamp(
        Number.isFinite(savingsTargetPct) ? Number(savingsTargetPct) : DEFAULT_SAVINGS_TARGET_PCT,
        5,
        80
      )
    },
    trend,
    trendDelta,
    comparableMonthsCount: comparablePoints.length,
    previousMonth,
    methodologyNote:
      'Historical scores are deterministically reconstructed from each month’s recorded transactions and that month’s own configured budget. Current goals are not substituted for missing past goal snapshots.',
    points,
    calculatedAt: asOf.toISOString()
  };
};

export const getFinancialHealthHistoryForUser = async (
  userId: string,
  options: { year: number; month: number; months: 3 | 6 | 12; savingsTargetPct?: number }
): Promise<FinancialHealthHistoryResult> => {
  const uid = String(userId || '').trim().toLowerCase();
  if (!uid) {
    throw new FinancialHealthValidationError('Authenticated user identifier is required.', 401);
  }

  const displayMonths = listTrailingYearMonths(options.year, options.month, options.months);
  const queryMonths = listTrailingYearMonths(
    options.year,
    options.month,
    options.months + STABILITY_LOOKBACK_MONTHS - 1
  );
  const startDate = `${queryMonths[0]}-01`;
  const lastDay = new Date(options.year, options.month, 0).getDate();
  const endDate = `${formatYearMonth(options.year, options.month)}-${pad2(lastDay)}`;

  // Just 2 scoped MongoDB queries total — no N+1 queries!
  const [transactions, budgets] = await Promise.all([
    Transaction.find({
      userId: uid,
      date: { $gte: startDate, $lte: endDate }
    })
      .select('type amount category description date')
      .lean(),
    Budget.find({
      userId: uid,
      yearMonth: { $in: displayMonths }
    })
      .select('yearMonth monthlyIncome categories')
      .lean()
  ]);

  const budgetsByMonth: Record<string, HealthBudgetInput | null> = {};
  for (const b of budgets) {
    budgetsByMonth[b.yearMonth] = {
      yearMonth: b.yearMonth,
      monthlyIncome: b.monthlyIncome,
      categories: b.categories
    };
  }

  return calculateFinancialHealthHistoryFromData({
    year: options.year,
    month: options.month,
    months: options.months,
    savingsTargetPct: options.savingsTargetPct,
    transactions,
    budgetsByMonth
  });
};

export const getFinancialHealthBreakdownWithInsights = async (
  userId: string,
  options: { year: number; month: number; savingsTargetPct?: number }
) => {
  const [current, history] = await Promise.all([
    getFinancialHealthForUser(userId, options),
    getFinancialHealthHistoryForUser(userId, { ...options, months: 3 })
  ]);

  const componentExplanations = buildComponentExplanations(current);
  const insights = buildRuleBasedInsights(current, history.previousMonth);

  return {
    ...current,
    previousMonth: history.previousMonth,
    componentExplanations,
    insights
  };
};
