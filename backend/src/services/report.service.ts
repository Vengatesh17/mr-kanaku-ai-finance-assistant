import { Transaction, Budget, Goal, TransactionType } from '../models/index.js';

export type DateFilterPreset =
  | 'today'
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'last_3_months'
  | 'this_year'
  | 'custom';

export interface ResolvedDateRange {
  preset: DateFilterPreset;
  startDate: string;
  endDate: string;
  label: string;
  granularity: 'day' | 'month';
}

export class ReportValidationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

const CATEGORY_COLORS: Record<string, string> = {
  'Food & Dining': '#D49D4F',
  Food: '#D49D4F',
  'Housing & Rent': '#A67B38',
  'Rent & Housing': '#A67B38',
  Utilities: '#F59E0B',
  Bills: '#F59E0B',
  Transportation: '#3B82F6',
  Transport: '#3B82F6',
  Shopping: '#EC4899',
  Entertainment: '#8B5CF6',
  Healthcare: '#10B981',
  Health: '#10B981',
  Education: '#06B6D4',
  'Personal Care': '#F43F5E',
  Investments: '#6366F1',
  'Other Expense': '#6B7280',
  Other: '#6B7280'
};

const FALLBACK_COLORS = [
  '#DFA752',
  '#3B82F6',
  '#10B981',
  '#EC4899',
  '#8B5CF6',
  '#F59E0B',
  '#06B6D4',
  '#F43F5E',
  '#6366F1',
  '#6B7280'
];

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

const pad2 = (n: number): string => String(n).padStart(2, '0');

const toDateString = (d: Date): string =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

const isValidDateString = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
};

export const normalizeDateString = (raw: unknown): string | null => {
  if (!raw) return null;
  const str = String(raw).trim();
  const match = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (match) {
    const candidate = `${match[1]}-${pad2(Number(match[2]))}-${pad2(Number(match[3]))}`;
    return isValidDateString(candidate) ? candidate : null;
  }
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return null;
  return toDateString(parsed);
};

const formatMonthLabel = (yearMonth: string): string => {
  const [yStr, mStr] = yearMonth.split('-');
  const mIdx = Number(mStr) - 1;
  const monthName = MONTH_NAMES[mIdx] || mStr;
  return `${monthName} ${yStr}`;
};

const formatDayLabel = (dateStr: string): string => {
  const [, mStr, dStr] = dateStr.split('-');
  const mIdx = Number(mStr) - 1;
  return `${Number(dStr)} ${MONTH_NAMES[mIdx] || mStr}`;
};

const listMonthsInRange = (startDate: string, endDate: string): string[] => {
  const [sy, sm] = startDate.split('-').map(Number);
  const [ey, em] = endDate.split('-').map(Number);
  const months: string[] = [];
  let y = sy;
  let m = sm;
  while (y < ey || (y === ey && m <= em)) {
    months.push(`${y}-${pad2(m)}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    if (months.length > 60) break;
  }
  return months;
};

const listDaysInRange = (startDate: string, endDate: string): string[] => {
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const cur = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  const days: string[] = [];
  while (cur <= end && days.length <= 62) {
    days.push(toDateString(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return days;
};

export const resolveDateRange = (
  presetRaw?: unknown,
  customStartRaw?: unknown,
  customEndRaw?: unknown
): ResolvedDateRange => {
  const allowed: DateFilterPreset[] = [
    'today',
    'this_week',
    'this_month',
    'last_month',
    'last_3_months',
    'this_year',
    'custom'
  ];
  const presetInput = String(presetRaw || 'this_month').trim().toLowerCase() as DateFilterPreset;
  const preset: DateFilterPreset = allowed.includes(presetInput) ? presetInput : 'this_month';

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-indexed

  if (preset === 'today') {
    const today = toDateString(now);
    return { preset, startDate: today, endDate: today, label: 'Today', granularity: 'day' };
  }

  if (preset === 'this_week') {
    const dayOfWeek = now.getDay(); // 0 Sun .. 6 Sat
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(year, month, now.getDate() + mondayOffset);
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
    return {
      preset,
      startDate: toDateString(monday),
      endDate: toDateString(sunday),
      label: 'This Week',
      granularity: 'day'
    };
  }

  if (preset === 'this_month') {
    const start = new Date(year, month, 1);
    const end = new Date(year, month + 1, 0);
    return {
      preset,
      startDate: toDateString(start),
      endDate: toDateString(end),
      label: 'This Month',
      granularity: 'day'
    };
  }

  if (preset === 'last_month') {
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0);
    return {
      preset,
      startDate: toDateString(start),
      endDate: toDateString(end),
      label: 'Last Month',
      granularity: 'day'
    };
  }

  if (preset === 'last_3_months') {
    const start = new Date(year, month - 2, 1);
    const end = new Date(year, month + 1, 0);
    return {
      preset,
      startDate: toDateString(start),
      endDate: toDateString(end),
      label: 'Last 3 Months',
      granularity: 'month'
    };
  }

  if (preset === 'this_year') {
    return {
      preset,
      startDate: `${year}-01-01`,
      endDate: `${year}-12-31`,
      label: `This Year (${year})`,
      granularity: 'month'
    };
  }

  // Custom date range
  const startDate = normalizeDateString(customStartRaw);
  const endDate = normalizeDateString(customEndRaw);
  if (!startDate || !endDate) {
    throw new ReportValidationError('Custom range requires valid startDate and endDate (YYYY-MM-DD).');
  }
  if (startDate > endDate) {
    throw new ReportValidationError('startDate cannot be after endDate.');
  }

  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const diffDays = Math.round(
    (new Date(ey, em - 1, ed).getTime() - new Date(sy, sm - 1, sd).getTime()) / (1000 * 60 * 60 * 24)
  );

  return {
    preset: 'custom',
    startDate,
    endDate,
    label: `${startDate} to ${endDate}`,
    granularity: diffDays <= 45 ? 'day' : 'month'
  };
};

interface SyncPayload {
  transactions?: Array<{
    id?: string;
    type?: string;
    amount?: number | string;
    category?: string;
    description?: string;
    date?: string;
  }>;
  budgets?: Record<
    string,
    {
      yearMonth?: string;
      monthlyIncome?: number | string;
      categories?: Array<{
        id?: string;
        name?: string;
        budget?: number | string;
        planned?: number | string;
        color?: string;
        icon?: string;
      }>;
    }
  >;
  goals?: Array<{
    id?: string;
    name?: string;
    category?: string;
    icon?: string;
    targetAmount?: number | string;
    currentAmount?: number | string;
    targetDate?: string;
  }>;
}

/**
 * Idempotently syncs the authenticated user's client-side records into MongoDB Atlas.
 * Only modifies documents marked `source: 'client'` so API-inserted MongoDB documents remain intact.
 */
export const syncUserFinanceData = async (userId: string, payload: SyncPayload) => {
  const result = {
    transactionsSynced: 0,
    budgetsSynced: 0,
    goalsSynced: 0
  };

  if (Array.isArray(payload.transactions)) {
    const validTxs = payload.transactions
      .map((tx) => {
        const normalizedDate = normalizeDateString(tx.date);
        const amount = Number(tx.amount);
        const type: TransactionType | null =
          tx.type === 'income' ? 'income' : tx.type === 'expense' ? 'expense' : null;
        if (!normalizedDate || !type || !Number.isFinite(amount) || amount < 0) return null;
        const clientId = String(tx.id || '').trim();
        if (!clientId) return null;
        return {
          clientId,
          type,
          amount: round2(amount),
          category: String(tx.category || (type === 'income' ? 'Other Income' : 'Other Expense')).trim(),
          description: String(tx.description || '').trim(),
          date: normalizedDate
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const activeClientIds = validTxs.map((t) => t.clientId);

    if (validTxs.length > 0) {
      await Transaction.bulkWrite(
        validTxs.map((t) => ({
          updateOne: {
            filter: { userId, clientId: t.clientId },
            update: {
              $set: {
                userId,
                clientId: t.clientId,
                type: t.type,
                amount: t.amount,
                category: t.category,
                description: t.description,
                date: t.date,
                source: 'client'
              }
            },
            upsert: true
          }
        }))
      );
    }

    await Transaction.deleteMany({
      userId,
      source: 'client',
      ...(activeClientIds.length > 0 ? { clientId: { $nin: activeClientIds } } : {})
    });

    result.transactionsSynced = validTxs.length;
  }

  if (payload.budgets && typeof payload.budgets === 'object' && !Array.isArray(payload.budgets)) {
    const budgetEntries = Object.entries(payload.budgets).filter(([ym, b]) => {
      const targetYm = String(b?.yearMonth || ym || '').trim();
      return /^\d{4}-\d{2}$/.test(targetYm);
    });

    if (budgetEntries.length > 0) {
      await Budget.bulkWrite(
        budgetEntries.map(([ym, b]) => {
          const yearMonth = String(b.yearMonth || ym).trim();
          const categories = Array.isArray(b.categories)
            ? b.categories.map((c) => ({
                id: String(c.id || `cat_${Date.now()}`),
                name: String(c.name || 'Other').trim(),
                budget: Math.max(0, Number(c.budget) || 0),
                planned: Math.max(0, Number(c.planned) || 0),
                color: String(c.color || '#D49D4F'),
                icon: String(c.icon || 'Layers')
              }))
            : [];
          return {
            updateOne: {
              filter: { userId, yearMonth },
              update: {
                $set: {
                  userId,
                  yearMonth,
                  monthlyIncome: Math.max(0, Number(b.monthlyIncome) || 0),
                  categories,
                  source: 'client'
                }
              },
              upsert: true
            }
          };
        })
      );
      result.budgetsSynced = budgetEntries.length;
    }
  }

  if (Array.isArray(payload.goals)) {
    const validGoals = payload.goals
      .map((g) => {
        const clientId = String(g.id || '').trim();
        if (!clientId || !g.name) return null;
        return {
          clientId,
          name: String(g.name).trim(),
          category: String(g.category || 'Other').trim(),
          icon: String(g.icon || 'Target').trim(),
          targetAmount: Math.max(0, Number(g.targetAmount) || 0),
          currentAmount: Math.max(0, Number(g.currentAmount) || 0),
          targetDate: String(g.targetDate || '').trim()
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const activeGoalIds = validGoals.map((g) => g.clientId);

    if (validGoals.length > 0) {
      await Goal.bulkWrite(
        validGoals.map((g) => ({
          updateOne: {
            filter: { userId, clientId: g.clientId },
            update: {
              $set: {
                userId,
                clientId: g.clientId,
                name: g.name,
                category: g.category,
                icon: g.icon,
                targetAmount: g.targetAmount,
                currentAmount: g.currentAmount,
                targetDate: g.targetDate,
                source: 'client'
              }
            },
            upsert: true
          }
        }))
      );
    }

    await Goal.deleteMany({
      userId,
      source: 'client',
      ...(activeGoalIds.length > 0 ? { clientId: { $nin: activeGoalIds } } : {})
    });

    result.goalsSynced = validGoals.length;
  }

  return result;
};

const buildMatchFilter = (userId: string, range: ResolvedDateRange) => ({
  userId,
  date: {
    $gte: range.startDate,
    $lte: range.endDate
  }
});

export const getFinancialSummary = async (userId: string, range: ResolvedDateRange) => {
  const match = buildMatchFilter(userId, range);

  const [totalsAgg, budgets, goals] = await Promise.all([
    Transaction.aggregate<{
      _id: string;
      total: number;
      count: number;
    }>([
      { $match: match },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      }
    ]),
    Budget.find({
      userId,
      yearMonth: {
        $gte: range.startDate.slice(0, 7),
        $lte: range.endDate.slice(0, 7)
      }
    }).lean(),
    Goal.find({ userId }).lean()
  ]);

  let totalIncome = 0;
  let totalExpenses = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  for (const row of totalsAgg) {
    if (row._id === 'income') {
      totalIncome = round2(row.total);
      incomeCount = row.count;
    } else if (row._id === 'expense') {
      totalExpenses = round2(row.total);
      expenseCount = row.count;
    }
  }

  const netSavings = round2(totalIncome - totalExpenses);
  const savingsRate = totalIncome > 0 ? round2((netSavings / totalIncome) * 100) : 0;
  const transactionCount = incomeCount + expenseCount;

  const totalBudgetLimit = round2(
    budgets.reduce(
      (sum, b) => sum + (b.categories || []).reduce((catSum, c) => catSum + (Number(c.budget) || 0), 0),
      0
    )
  );
  const totalPlannedBudget = round2(
    budgets.reduce(
      (sum, b) => sum + (b.categories || []).reduce((catSum, c) => catSum + (Number(c.planned) || 0), 0),
      0
    )
  );

  const totalGoalsTarget = round2(goals.reduce((sum, g) => sum + (Number(g.targetAmount) || 0), 0));
  const totalGoalsSaved = round2(goals.reduce((sum, g) => sum + (Number(g.currentAmount) || 0), 0));

  return {
    totalIncome,
    totalExpenses,
    netSavings,
    savingsRate,
    transactionCount,
    incomeCount,
    expenseCount,
    budgetSummary: {
      monthsTracked: budgets.length,
      totalBudgetLimit,
      totalPlannedBudget,
      utilizationRate: totalBudgetLimit > 0 ? round2((totalExpenses / totalBudgetLimit) * 100) : 0
    },
    goalsSummary: {
      totalGoals: goals.length,
      totalTarget: totalGoalsTarget,
      totalSaved: totalGoalsSaved,
      progressPercent: totalGoalsTarget > 0 ? round2((totalGoalsSaved / totalGoalsTarget) * 100) : 0
    },
    dateRange: range
  };
};

export const getMonthlyReports = async (userId: string, range: ResolvedDateRange) => {
  // For single-day or single-month presets, provide up to the last 6 months ending at range.endDate
  // for meaningful month-wise comparisons, while also returning the exact months inside range.
  const endYm = range.endDate.slice(0, 7);
  const [ey, em] = endYm.split('-').map(Number);
  const sixMonthsBack = new Date(ey, em - 6, 1);
  const sixMonthStartStr = toDateString(sixMonthsBack);

  const queryStart =
    range.preset === 'today' || range.preset === 'this_week' || range.preset === 'this_month' || range.preset === 'last_month'
      ? (sixMonthStartStr < range.startDate ? sixMonthStartStr : range.startDate)
      : range.startDate;

  const monthlyAgg = await Transaction.aggregate<{
    _id: { yearMonth: string; type: string };
    total: number;
    count: number;
  }>([
    {
      $match: {
        userId,
        date: {
          $gte: queryStart,
          $lte: range.endDate
        }
      }
    },
    {
      $group: {
        _id: {
          yearMonth: { $substrCP: ['$date', 0, 7] },
          type: '$type'
        },
        total: { $sum: '$amount' },
        count: { $sum: 1 }
      }
    }
  ]);

  const monthBuckets = new Map<
    string,
    { income: number; expenses: number; transactionCount: number }
  >();

  for (const ym of listMonthsInRange(queryStart, range.endDate)) {
    monthBuckets.set(ym, { income: 0, expenses: 0, transactionCount: 0 });
  }

  for (const row of monthlyAgg) {
    const ym = row._id.yearMonth;
    if (!monthBuckets.has(ym)) {
      monthBuckets.set(ym, { income: 0, expenses: 0, transactionCount: 0 });
    }
    const bucket = monthBuckets.get(ym)!;
    if (row._id.type === 'income') {
      bucket.income = round2(bucket.income + row.total);
    } else if (row._id.type === 'expense') {
      bucket.expenses = round2(bucket.expenses + row.total);
    }
    bucket.transactionCount += row.count;
  }

  const months = Array.from(monthBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([yearMonth, bucket]) => {
      const netSavings = round2(bucket.income - bucket.expenses);
      const savingsRate = bucket.income > 0 ? round2((netSavings / bucket.income) * 100) : 0;
      return {
        yearMonth,
        label: formatMonthLabel(yearMonth),
        income: bucket.income,
        expenses: bucket.expenses,
        netSavings,
        savingsRate,
        transactionCount: bucket.transactionCount
      };
    });

  const activeMonths = months.filter((m) => m.transactionCount > 0);
  const divisor = activeMonths.length || months.length || 1;
  const totalIncome = round2(months.reduce((s, m) => s + m.income, 0));
  const totalExpenses = round2(months.reduce((s, m) => s + m.expenses, 0));
  const netSavings = round2(totalIncome - totalExpenses);

  const selectedEndMonth =
    months.find((m) => m.yearMonth === endYm) || months[months.length - 1] || null;

  return {
    months,
    currentMonth: selectedEndMonth,
    averages: {
      avgMonthlyIncome: round2(totalIncome / divisor),
      avgMonthlyExpenses: round2(totalExpenses / divisor),
      avgMonthlySavings: round2(netSavings / divisor)
    },
    totals: {
      totalIncome,
      totalExpenses,
      netSavings,
      savingsRate: totalIncome > 0 ? round2((netSavings / totalIncome) * 100) : 0
    },
    dateRange: range
  };
};

export const getCategoryBreakdown = async (userId: string, range: ResolvedDateRange) => {
  const match = {
    ...buildMatchFilter(userId, range),
    type: 'expense'
  };

  const categoryAgg = await Transaction.aggregate<{
    _id: string;
    amount: number;
    count: number;
  }>([
    { $match: match },
    {
      $group: {
        _id: '$category',
        amount: { $sum: '$amount' },
        count: { $sum: 1 }
      }
    },
    { $sort: { amount: -1 } }
  ]);

  const totalExpenses = round2(categoryAgg.reduce((sum, item) => sum + item.amount, 0));

  const categories = categoryAgg.map((item, idx) => {
    const categoryName = item._id || 'Other Expense';
    const amount = round2(item.amount);
    const percentage = totalExpenses > 0 ? round2((amount / totalExpenses) * 100) : 0;
    return {
      category: categoryName,
      amount,
      count: item.count,
      percentage,
      color: CATEGORY_COLORS[categoryName] || FALLBACK_COLORS[idx % FALLBACK_COLORS.length]
    };
  });

  return {
    totalExpenses,
    categoryCount: categories.length,
    topCategory: categories[0] || null,
    categories,
    dateRange: range
  };
};

export const getIncomeExpenseTrends = async (userId: string, range: ResolvedDateRange) => {
  const match = buildMatchFilter(userId, range);
  const useDaily = range.granularity === 'day';

  const trendAgg = await Transaction.aggregate<{
    _id: { period: string; type: string };
    total: number;
    count: number;
  }>([
    { $match: match },
    {
      $group: {
        _id: {
          period: useDaily ? '$date' : { $substrCP: ['$date', 0, 7] },
          type: '$type'
        },
        total: { $sum: '$amount' },
        count: { $sum: 1 }
      }
    }
  ]);

  const periodKeys = useDaily
    ? listDaysInRange(range.startDate, range.endDate)
    : listMonthsInRange(range.startDate, range.endDate);

  const buckets = new Map<string, { income: number; expenses: number; count: number }>();
  for (const key of periodKeys) {
    buckets.set(key, { income: 0, expenses: 0, count: 0 });
  }

  for (const row of trendAgg) {
    const key = row._id.period;
    if (!buckets.has(key)) {
      buckets.set(key, { income: 0, expenses: 0, count: 0 });
    }
    const b = buckets.get(key)!;
    if (row._id.type === 'income') b.income = round2(b.income + row.total);
    else if (row._id.type === 'expense') b.expenses = round2(b.expenses + row.total);
    b.count += row.count;
  }

  let runningCumulativeSavings = 0;
  const trends = Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([period, b]) => {
      const netSavings = round2(b.income - b.expenses);
      runningCumulativeSavings = round2(runningCumulativeSavings + netSavings);
      const savingsRate = b.income > 0 ? round2((netSavings / b.income) * 100) : 0;
      return {
        period,
        label: useDaily ? formatDayLabel(period) : formatMonthLabel(period),
        income: b.income,
        expenses: b.expenses,
        netSavings,
        cumulativeSavings: runningCumulativeSavings,
        savingsRate,
        transactionCount: b.count
      };
    });

  return {
    granularity: range.granularity,
    trends,
    dateRange: range
  };
};

export const getFilteredTransactions = async (
  userId: string,
  range: ResolvedDateRange,
  options: { type?: string; category?: string; search?: string; limit?: number } = {}
) => {
  const query: Record<string, any> = buildMatchFilter(userId, range);

  if (options.type === 'income' || options.type === 'expense') {
    query.type = options.type;
  }
  if (options.category && options.category !== 'all') {
    query.category = options.category;
  }
  if (options.search && options.search.trim()) {
    const escaped = options.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    query.$or = [{ description: regex }, { category: regex }];
  }

  const limit =
    options.limit && Number.isFinite(options.limit)
      ? Math.min(1000, Math.max(1, Math.round(options.limit)))
      : 500;

  const docs = await Transaction.find(query)
    .sort({ date: -1, createdAt: -1 })
    .limit(limit)
    .lean();

  const transactions = docs.map((doc) => ({
    id: doc.clientId || String(doc._id),
    _id: String(doc._id),
    userId: doc.userId,
    type: doc.type,
    amount: doc.amount,
    category: doc.category,
    description: doc.description,
    date: doc.date,
    createdAt: doc.createdAt
  }));

  return {
    count: transactions.length,
    transactions,
    dateRange: range
  };
};

export const getFullReportOverview = async (
  userId: string,
  range: ResolvedDateRange,
  options: { type?: string; category?: string; search?: string } = {}
) => {
  const [summary, monthly, categories, trends, txResult] = await Promise.all([
    getFinancialSummary(userId, range),
    getMonthlyReports(userId, range),
    getCategoryBreakdown(userId, range),
    getIncomeExpenseTrends(userId, range),
    getFilteredTransactions(userId, range, options)
  ]);

  return {
    summary,
    monthly,
    categories,
    trends,
    transactions: txResult.transactions,
    dateRange: range
  };
};
