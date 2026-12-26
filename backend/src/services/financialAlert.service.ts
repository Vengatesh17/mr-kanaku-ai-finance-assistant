import {
  Budget,
  Goal,
  IFinancialAlertPreferences,
  NotificationSeverity,
  SecurityNotification,
  Transaction,
  User
} from '../models/index.js';
import {
  calculateFinancialHealthFromData,
  FORMULA_VERSION,
  HealthBudgetInput,
  HealthGoalInput,
  HealthTransactionInput
} from './financialHealth.service.js';
import {
  CANONICAL_DEFAULT_SETTINGS,
  isInsideQuietHours,
  mergeWithDefaultSettings,
  resolveEffectiveIncomeDay
} from './settings.service.js';
import { sanitizeText } from '../utils/security.util.js';

export const DEFAULT_FINANCIAL_ALERT_PREFS: IFinancialAlertPreferences = CANONICAL_DEFAULT_SETTINGS;

export interface EvaluatedFinancialAlert {
  eventKey: string;
  alertType: string;
  severity: Exclude<NotificationSeverity, 'critical'>; // never collides with critical security modal!
  title: string;
  description: string;
  amountOrPct: string;
  period: string;
  actionUrl: string;
  escalatesKeys?: string[];
}

export interface AlertEvaluationInput {
  userId: string;
  asOfDate?: Date;
  prefs?: Partial<IFinancialAlertPreferences>;
  transactions: HealthTransactionInput[];
  budgetsByMonth: Record<string, HealthBudgetInput | null>;
  goals: Array<HealthGoalInput & { clientId?: string; _id?: any }>;
  allTimeRecordedBalance?: number | null;
}

export interface AlertEvaluationOutput {
  toEmit: EvaluatedFinancialAlert[];
  toResolveKeys: string[];
  evaluatedPeriod: string;
}

const pad2 = (n: number) => String(n).padStart(2, '0');
const round2 = (n: number) => (Number.isFinite(n) ? Math.round((n + Number.EPSILON) * 100) / 100 : 0);
const slug = (s: string) => String(s || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'item';

const formatInr = (n: number) => `₹${Math.round(Math.abs(n)).toLocaleString('en-IN')}`;

const INTERNAL_TRANSFER_RE =
  /\b(internal\s*transfer|self\s*transfer|own\s*account|account\s*transfer|transfer\s*(to|from)\s*(savings|self|own|bank|wallet))\b/i;
const REFUND_RE = /\b(refund|cashback|reversal|reimburs(?:e|ement)?|chargeback)\b/i;

const ALIAS_MAP: Record<string, string> = {
  food: 'food', 'food & dining': 'food', dining: 'food', groceries: 'food',
  'housing & rent': 'housing', 'rent & housing': 'housing', housing: 'housing', rent: 'housing',
  utilities: 'utilities', bills: 'utilities', 'bills & utilities': 'utilities',
  transportation: 'transport', transport: 'transport',
  healthcare: 'health', health: 'health', medical: 'health',
  shopping: 'shopping', entertainment: 'entertainment', education: 'education',
  other: 'other', 'other expense': 'other'
};

const canonCat = (raw: string) => {
  const c = String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return ALIAS_MAP[c] || c || 'other';
};

const getLocalDateParts = (date: Date, timezone = 'Asia/Kolkata') => {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(date);
    const y = Number(parts.find((p) => p.type === 'year')?.value || date.getFullYear());
    const m = Number(parts.find((p) => p.type === 'month')?.value || date.getMonth() + 1);
    const d = Number(parts.find((p) => p.type === 'day')?.value || date.getDate());
    return { year: y, month: m, day: d, ym: `${y}-${pad2(m)}` };
  } catch {
    return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate(), ym: `${date.getFullYear()}-${pad2(date.getMonth() + 1)}` };
  }
};

const prevYearMonth = (year: number, month: number) => {
  if (month === 1) return { year: year - 1, month: 12, ym: `${year - 1}-12` };
  return { year, month: month - 1, ym: `${year}-${pad2(month - 1)}` };
};

const listPrevMonths = (year: number, month: number, count: number): string[] => {
  const list: string[] = [];
  let y = year;
  let m = month;
  for (let i = 0; i < count; i += 1) {
    const p = prevYearMonth(y, m);
    y = p.year;
    m = p.month;
    list.unshift(p.ym);
  }
  return list;
};

/**
 * Pure deterministic Smart Financial Alert Engine (zero Gemini AI, zero DB writes).
 */
export const evaluateFinancialAlerts = (input: AlertEvaluationInput): AlertEvaluationOutput => {
  const prefs = mergeWithDefaultSettings(input.prefs || null);
  const warningPct = Math.min(99, Math.max(1, prefs.budgetWarningPct || 80));
  const declineThreshold = Math.min(100, Math.max(1, prefs.healthDeclineThreshold || 10));

  const asOf = input.asOfDate || new Date();
  const { year, month, day, ym: currentYM } = getLocalDateParts(asOf, prefs.timezone);
  const prev = prevYearMonth(year, month);
  const prior3Months = listPrevMonths(year, month, 3);

  const toEmit: EvaluatedFinancialAlert[] = [];
  const toResolveKeys: string[] = [];

  // Deduplicate & sanitize transactions (exclude internal transfers, net refunds)
  const seen = new Set<string>();
  const cleanTxs: Array<{ type: 'income' | 'expense'; amount: number; category: string; canon: string; description: string; date: string; ym: string; isRefund: boolean }> = [];

  for (const raw of input.transactions || []) {
    if (!raw || (raw as any).deleted === true) continue;
    const type = raw.type === 'income' || raw.type === 'expense' ? raw.type : null;
    const amount = Number(raw.amount);
    const date = String(raw.date || '').trim();
    if (!type || !Number.isFinite(amount) || amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const category = String(raw.category || (type === 'income' ? 'Income' : 'Other')).trim();
    const description = String(raw.description || '').trim();
    if (INTERNAL_TRANSFER_RE.test(category) || INTERNAL_TRANSFER_RE.test(description) || category.toLowerCase() === 'transfer') {
      continue;
    }
    const fp = `${type}|${round2(amount)}|${category.toLowerCase()}|${description.toLowerCase()}|${date}`;
    if (seen.has(fp)) continue;
    seen.add(fp);
    cleanTxs.push({
      type,
      amount: round2(amount),
      category,
      canon: canonCat(category),
      description,
      date,
      ym: date.slice(0, 7),
      isRefund: type === 'income' && (REFUND_RE.test(category) || REFUND_RE.test(description))
    });
  }

  // Monthly aggregates
  let curIncome = 0;
  let curGrossExp = 0;
  let curRefunds = 0;
  let curExpenseCount = 0;
  const curCatExp = new Map<string, number>();
  const priorCatExp = new Map<string, Map<string, number>>(); // ym -> canon -> net expense
  const priorMonthActivity = new Set<string>();

  for (const tx of cleanTxs) {
    if (tx.ym === currentYM) {
      if (tx.type === 'income') {
        if (tx.isRefund) {
          curRefunds = round2(curRefunds + tx.amount);
          const refCanon = canonCat(tx.category);
          curCatExp.set(refCanon, round2(Math.max(0, (curCatExp.get(refCanon) || 0) - tx.amount)));
        } else {
          curIncome = round2(curIncome + tx.amount);
        }
      } else {
        curGrossExp = round2(curGrossExp + tx.amount);
        curExpenseCount += 1;
        curCatExp.set(tx.canon, round2((curCatExp.get(tx.canon) || 0) + tx.amount));
      }
    } else if (prior3Months.includes(tx.ym)) {
      priorMonthActivity.add(tx.ym);
      if (!priorCatExp.has(tx.ym)) priorCatExp.set(tx.ym, new Map());
      const map = priorCatExp.get(tx.ym)!;
      if (tx.type === 'expense') {
        map.set(tx.canon, round2((map.get(tx.canon) || 0) + tx.amount));
      } else if (tx.isRefund) {
        map.set(tx.canon, round2(Math.max(0, (map.get(tx.canon) || 0) - tx.amount)));
      }
    }
  }

  const curExpenses = round2(Math.max(0, curGrossExp - curRefunds));
  const curSavings = round2(curIncome - curExpenses);
  const curSavingsRate = curIncome > 0 ? round2((curSavings / curIncome) * 100) : null;

  // ------------------------------------------
  // 1. Budget Warning (80%), Limit Reached (100%), Exceeded (>100%)
  // ------------------------------------------
  const curBudget = input.budgetsByMonth?.[currentYM] || null;
  if (prefs.budgetAlerts && curBudget?.categories?.length) {
    for (const cat of curBudget.categories) {
      const limit = Number(cat?.budget);
      const name = String(cat?.name || '').trim();
      if (!name || !Number.isFinite(limit) || limit <= 0) continue;

      const canon = canonCat(name);
      const spent = round2(curCatExp.get(canon) || 0);
      const utilPct = round2((spent / limit) * 100);
      const key80 = `fin:budget_80:${slug(name)}:${currentYM}`;
      const key100 = `fin:budget_100:${slug(name)}:${currentYM}`;
      const keyOver = `fin:budget_exceeded:${slug(name)}:${currentYM}`;

      if (utilPct > 100) {
        const exceededBy = round2(spent - limit);
        if (prefs.budgetExceededAlerts) {
          toEmit.push({
            eventKey: keyOver,
            alertType: 'budget_exceeded',
            severity: 'high',
            title: `${name} Budget Exceeded`,
            description: `Actual spending (${formatInr(spent)}) exceeded your ${formatInr(limit)} budget by ${formatInr(exceededBy)} for ${currentYM}.`,
            amountOrPct: `${utilPct}%`,
            period: currentYM,
            actionUrl: '/budgets',
            escalatesKeys: [key80, key100]
          });
        }
      } else if (utilPct === 100) {
        if (prefs.budgetLimitAlerts) {
          toEmit.push({
            eventKey: key100,
            alertType: 'budget_limit_100',
            severity: 'warning',
            title: `${name} Budget Limit Reached`,
            description: `You have used 100% (${formatInr(spent)}) of your ${name} budget (${formatInr(limit)}) for ${currentYM}.`,
            amountOrPct: '100%',
            period: currentYM,
            actionUrl: '/budgets',
            escalatesKeys: [key80]
          });
        }
        toResolveKeys.push(keyOver);
      } else if (utilPct >= warningPct) {
        if (prefs.budgetWarningAlerts) {
          toEmit.push({
            eventKey: key80,
            alertType: 'budget_warning_80',
            severity: 'warning',
            title: `${name} Budget Near Limit`,
            description: `You have used ${utilPct}% (${formatInr(spent)} of ${formatInr(limit)}) of your ${name} budget for ${currentYM}.`,
            amountOrPct: `${utilPct}%`,
            period: currentYM,
            actionUrl: '/budgets'
          });
        }
        toResolveKeys.push(key100, keyOver);
      } else {
        toResolveKeys.push(key80, key100, keyOver);
      }
    }
  }

  // ------------------------------------------
  // 2. Overspending Alert (requires recorded income > 0)
  // ------------------------------------------
  const overspendKey = `fin:overspending:monthly:${currentYM}`;
  if (prefs.overspendingAlerts && curIncome > 0) {
    if (curExpenses > curIncome) {
      const deficit = round2(curExpenses - curIncome);
      toEmit.push({
        eventKey: overspendKey,
        alertType: 'overspending',
        severity: 'high',
        title: 'Monthly Overspending Detected',
        description: `Recorded expenses exceed recorded income by ${formatInr(deficit)} for ${currentYM} (recorded cash flow, not verified bank balance).`,
        amountOrPct: `-${formatInr(deficit)}`,
        period: currentYM,
        actionUrl: `/analytics?tab=financial-health&month=${month}&year=${year}`
      });
    } else {
      toResolveKeys.push(overspendKey);
    }
  }

  // ------------------------------------------
  // 3. Low Recorded Balance Alert (inactive until enabled & threshold configured)
  // ------------------------------------------
  if (
    prefs.lowBalanceAlerts &&
    typeof prefs.lowBalanceThreshold === 'number' &&
    Number.isFinite(prefs.lowBalanceThreshold) &&
    prefs.lowBalanceThreshold >= 0
  ) {
    const lowBalKey = `fin:low_balance:account:${currentYM}`;
    const balance =
      typeof input.allTimeRecordedBalance === 'number' && Number.isFinite(input.allTimeRecordedBalance)
        ? round2(input.allTimeRecordedBalance)
        : round2(
            cleanTxs.reduce((acc, t) => acc + (t.type === 'income' ? t.amount : -t.amount), 0)
          );
    if (balance < prefs.lowBalanceThreshold) {
      toEmit.push({
        eventKey: lowBalKey,
        alertType: 'low_balance',
        severity: 'high',
        title: 'Low Recorded Balance',
        description: `Your recorded MR Kanaku balance (${formatInr(balance)}) is below your ${formatInr(prefs.lowBalanceThreshold)} threshold. This is not a verified bank balance.`,
        amountOrPct: formatInr(balance),
        period: currentYM,
        actionUrl: '/transactions'
      });
    } else {
      toResolveKeys.push(lowBalKey);
    }
  }

  // ------------------------------------------
  // 4. Low Savings Alert (avoids premature alert in first 7 days of month)
  // ------------------------------------------
  const lowSavKey = `fin:low_savings:monthly:${currentYM}`;
  if (prefs.lowSavingsAlerts && curIncome > 0 && curExpenseCount > 0 && day >= 8 && curSavingsRate !== null) {
    if (curSavingsRate < prefs.savingsTargetPct) {
      toEmit.push({
        eventKey: lowSavKey,
        alertType: 'low_savings',
        severity: 'warning',
        title: 'Savings Rate Below Target',
        description: `Your actual savings rate for ${currentYM} is ${curSavingsRate}%, below your ${prefs.savingsTargetPct}% target.`,
        amountOrPct: `${curSavingsRate}%`,
        period: currentYM,
        actionUrl: `/analytics?tab=financial-health&month=${month}&year=${year}`
      });
    } else {
      toResolveKeys.push(lowSavKey);
    }
  }

  // ------------------------------------------
  // 5. Unusual Spending Detection (>= 3 completed prior months baseline)
  // ------------------------------------------
  if (prefs.unusualSpendingAlerts && priorMonthActivity.size >= 3) {
    const thresholdPct = prefs.unusualSpendingThresholdPct || 50;
    const minDiff = prefs.unusualSpendingMinDiff ?? 1000;

    for (const [canon, spent] of curCatExp.entries()) {
      const priorValues = prior3Months.map((ym) => priorCatExp.get(ym)?.get(canon) || 0).filter((v) => v > 0);
      if (priorValues.length < 3) continue;
      const avg = priorValues.reduce((s, v) => s + v, 0) / priorValues.length;
      const diff = round2(spent - avg);
      const pctAbove = avg > 0 ? round2((diff / avg) * 100) : 0;

      const uKey = `fin:unusual_spending:${slug(canon)}:${currentYM}`;
      if (pctAbove >= thresholdPct && diff >= minDiff) {
        toEmit.push({
          eventKey: uKey,
          alertType: 'unusual_spending',
          severity: 'warning',
          title: `Unusual Spending: ${canon.charAt(0).toUpperCase() + canon.slice(1)}`,
          description: `Spending of ${formatInr(spent)} is ${pctAbove}% (${formatInr(diff)}) above your 3-month average of ${formatInr(avg)}. Review to verify (not classified as fraud).`,
          amountOrPct: `+${pctAbove}%`,
          period: currentYM,
          actionUrl: '/reports'
        });
      } else {
        toResolveKeys.push(uKey);
      }
    }
  }

  // ------------------------------------------
  // 6. Financial Goal Alerts (Achievement, Deadline, Pace)
  // ------------------------------------------
  if (prefs.goalAlerts) {
    const reminderDays = Math.max(1, prefs.goalReminderDays || 7);
    for (const g of input.goals || []) {
      const target = Number(g?.targetAmount);
      const saved = Math.max(0, Number(g?.currentAmount) || 0);
      const name = String(g?.name || '').trim();
      if (!name || !Number.isFinite(target) || target <= 0) continue;
      const entityId = slug(String(g.clientId || g._id || name));

      if (saved >= target) {
        if (prefs.goalAchievementAlerts) {
          toEmit.push({
            eventKey: `fin:goal_achieved:${entityId}`,
            alertType: 'goal_achieved',
            severity: 'success',
            title: `Goal Achieved: ${name}`,
            description: `Congratulations! You reached your target of ${formatInr(target)} for "${name}".`,
            amountOrPct: '100%',
            period: currentYM,
            actionUrl: '/goals'
          });
        }
        continue;
      }

      const targetDateStr = String(g.targetDate || '').trim();
      if (prefs.goalDeadlineAlerts && /^\d{4}-\d{2}-\d{2}$/.test(targetDateStr)) {
        const [ty, tm, td] = targetDateStr.split('-').map(Number);
        const deadline = new Date(ty, tm - 1, td);
        const daysLeft = Math.ceil((deadline.getTime() - asOf.getTime()) / (24 * 60 * 60 * 1000));
        if (daysLeft >= 0 && daysLeft <= reminderDays) {
          const pct = round2((saved / target) * 100);
          toEmit.push({
            eventKey: `fin:goal_deadline:${entityId}:${targetDateStr}`,
            alertType: 'goal_deadline_reminder',
            severity: 'reminder',
            title: `Goal Deadline Approaching: ${name}`,
            description: `${daysLeft === 0 ? 'Due today' : `${daysLeft} day(s) left`} for "${name}". Progress: ${pct}% (${formatInr(saved)} of ${formatInr(target)}).`,
            amountOrPct: `${pct}%`,
            period: currentYM,
            actionUrl: '/goals'
          });
        }
      }
    }
  }

  // ------------------------------------------
  // 7. Configured Income Reminder (inactive until enabled; handles shorter months + grace days)
  // ------------------------------------------
  if (
    prefs.incomeReminderSchedule?.enabled &&
    typeof prefs.incomeReminderSchedule.expectedDay === 'number' &&
    prefs.incomeReminderSchedule.expectedDay >= 1 &&
    prefs.incomeReminderSchedule.expectedDay <= 31 &&
    curIncome <= 0
  ) {
    const effectiveDay = resolveEffectiveIncomeDay(prefs.incomeReminderSchedule.expectedDay, year, month);
    const graceDays = Math.max(0, prefs.incomeReminderSchedule.graceDays || 0);
    if (day >= effectiveDay + graceDays) {
      const label = prefs.incomeReminderSchedule.label || 'Expected Income';
      const expectedAmt = prefs.incomeReminderSchedule.expectedAmount;
      toEmit.push({
        eventKey: `fin:income_reminder:${currentYM}`,
        alertType: 'income_reminder',
        severity: 'reminder',
        title: `Income Reminder: ${label}`,
        description: `No income has been recorded yet for ${currentYM}${expectedAmt ? ` (expected around ${formatInr(expectedAmt)})` : ''}. Record it if received.`,
        amountOrPct: expectedAmt ? formatInr(expectedAmt) : currentYM,
        period: currentYM,
        actionUrl: '/transactions'
      });
    }
  } else if (curIncome > 0) {
    toResolveKeys.push(`fin:income_reminder:${currentYM}`);
  }

  // ------------------------------------------
  // 8. Financial Health Decline (>= 10 pts across compatible complete/comparable periods)
  // ------------------------------------------
  if (prefs.healthDeclineAlerts) {
    const curHealth = calculateFinancialHealthFromData({
      year,
      month,
      savingsTargetPct: prefs.savingsTargetPct,
      transactions: cleanTxs,
      budget: curBudget,
      goals: [],
      asOfDate: asOf
    });
    const prevHealth = calculateFinancialHealthFromData({
      year: prev.year,
      month: prev.month,
      savingsTargetPct: prefs.savingsTargetPct,
      transactions: cleanTxs,
      budget: input.budgetsByMonth?.[prev.ym] || null,
      goals: [],
      asOfDate: asOf
    });

    if (
      curHealth.score !== null &&
      prevHealth.score !== null &&
      curHealth.formulaVersion === prevHealth.formulaVersion &&
      curHealth.dataCompleteness !== 'insufficient_data' &&
      prevHealth.dataCompleteness !== 'insufficient_data' &&
      curHealth.availableWeight === prevHealth.availableWeight
    ) {
      const delta = curHealth.score - prevHealth.score;
      if (delta <= -declineThreshold) {
        const drops: string[] = [];
        for (const key of ['savingsRate', 'expenseManagement', 'budgetDiscipline', 'financialStability'] as const) {
          const c = curHealth.components[key].score;
          const p = prevHealth.components[key].score;
          if (c !== null && p !== null && c < p) {
            drops.push(curHealth.components[key].label);
          }
        }
        toEmit.push({
          eventKey: `fin:health_decline:${currentYM}`,
          alertType: 'health_score_decline',
          severity: 'warning',
          title: 'Financial Health Score Declined',
          description: `Score dropped by ${Math.abs(delta)} points (${prevHealth.score} → ${curHealth.score})${drops.length ? `. Main drivers: ${drops.slice(0, 2).join(', ')}.` : '.'}`,
          amountOrPct: `${delta} pts`,
          period: currentYM,
          actionUrl: `/analytics?tab=financial-health&month=${month}&year=${year}`
        });
      }
    }
  }

  // ------------------------------------------
  // 9. Monthly Financial Summary (once per completed previous month)
  // ------------------------------------------
  if (prefs.monthlySummaryAlerts) {
    const prevHealthSummary = calculateFinancialHealthFromData({
      year: prev.year,
      month: prev.month,
      savingsTargetPct: prefs.savingsTargetPct,
      transactions: cleanTxs,
      budget: input.budgetsByMonth?.[prev.ym] || null,
      goals: [],
      asOfDate: asOf
    });
    if (prevHealthSummary.summary.transactionCount > 0) {
      toEmit.push({
        eventKey: `fin:monthly_summary:${prev.ym}`,
        alertType: 'monthly_summary',
        severity: 'info',
        title: `Monthly Summary Ready: ${prev.ym}`,
        description: `Recorded income ${formatInr(prevHealthSummary.summary.actualIncome)}, expenses ${formatInr(prevHealthSummary.summary.actualExpenses)}, savings ${formatInr(prevHealthSummary.summary.actualSavings)}.`,
        amountOrPct: prevHealthSummary.score !== null ? `${prevHealthSummary.score}/100` : prev.ym,
        period: prev.ym,
        actionUrl: `/analytics?tab=financial-health&month=${prev.month}&year=${prev.year}`
      });
    }
  }

  return { toEmit, toResolveKeys, evaluatedPeriod: currentYM };
};

// Lightweight catch-up throttle (safe under Render free-tier sleep/wake)
const lastCatchUpByUser = new Map<string, number>();
const CATCH_UP_COOLDOWN_MS = 5 * 60 * 1000;

/**
 * Evaluates and atomically persists financial alerts for an authenticated user.
 * Safe against concurrent requests and multiple browser tabs via atomic upsert on eventKey.
 */
export const evaluateAndPersistFinancialAlertsForUser = async (
  userId: string,
  options: { force?: boolean } = {}
) => {
  const uid = String(userId || '').trim().toLowerCase();
  if (!uid) return { emitted: 0, resolved: 0 };

  const nowMs = Date.now();
  if (!options.force) {
    const last = lastCatchUpByUser.get(uid) || 0;
    if (nowMs - last < CATCH_UP_COOLDOWN_MS) {
      return { skipped: true, emitted: 0, resolved: 0 };
    }
  }
  lastCatchUpByUser.set(uid, nowMs);

  const userDoc = await User.findOne({ email: uid }).select('financialAlertPreferences').lean();
  const prefs = mergeWithDefaultSettings(userDoc?.financialAlertPreferences || null);

  const asOf = new Date();
  const quietActive = isInsideQuietHours(asOf, prefs.quietHours, prefs.timezone);
  const { year, month } = getLocalDateParts(asOf, prefs.timezone);
  const queryStartMonths = listPrevMonths(year, month, 7);
  const startDate = `${queryStartMonths[0]}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const endDate = `${year}-${pad2(month)}-${pad2(lastDay)}`;
  const prev = prevYearMonth(year, month);
  const currentYM = `${year}-${pad2(month)}`;

  const [transactions, budgets, goals, allTimeTxs] = await Promise.all([
    Transaction.find({ userId: uid, date: { $gte: startDate, $lte: endDate } })
      .select('type amount category description date')
      .lean(),
    Budget.find({ userId: uid, yearMonth: { $in: [currentYM, prev.ym] } })
      .select('yearMonth monthlyIncome categories')
      .lean(),
    Goal.find({ userId: uid })
      .select('clientId name targetAmount currentAmount targetDate createdAt')
      .lean(),
    typeof prefs.lowBalanceThreshold === 'number'
      ? Transaction.find({ userId: uid }).select('type amount category description').lean()
      : Promise.resolve([])
  ]);

  const budgetsByMonth: Record<string, HealthBudgetInput | null> = {};
  for (const b of budgets) {
    budgetsByMonth[b.yearMonth] = { yearMonth: b.yearMonth, monthlyIncome: b.monthlyIncome, categories: b.categories };
  }

  let allTimeRecordedBalance: number | null = null;
  if (typeof prefs.lowBalanceThreshold === 'number') {
    allTimeRecordedBalance = round2(
      allTimeTxs.reduce((sum, t) => {
        if (INTERNAL_TRANSFER_RE.test(t.category || '') || INTERNAL_TRANSFER_RE.test(t.description || '')) return sum;
        return sum + (t.type === 'income' ? Number(t.amount || 0) : -Number(t.amount || 0));
      }, 0)
    );
  }

  const { toEmit, toResolveKeys } = evaluateFinancialAlerts({
    userId: uid,
    asOfDate: asOf,
    prefs,
    transactions,
    budgetsByMonth,
    goals,
    allTimeRecordedBalance
  });

  let emitted = 0;
  let resolved = 0;
  const now = new Date();

  if (toResolveKeys.length > 0) {
    const res = await SecurityNotification.updateMany(
      { userId: uid, category: 'financial', eventKey: { $in: toResolveKeys }, active: true },
      { $set: { active: false, resolvedAt: now } }
    );
    resolved += res.modifiedCount;
  }

  for (const alert of toEmit) {
    // Escalation: mark lower-severity alert keys resolved first
    if (alert.escalatesKeys?.length) {
      await SecurityNotification.updateMany(
        { userId: uid, category: 'financial', eventKey: { $in: alert.escalatesKeys }, active: true },
        { $set: { active: false, resolvedAt: now } }
      );
    }

    // Atomic duplicate-safe upsert across concurrent requests & tabs
    const existing = await SecurityNotification.findOneAndUpdate(
      { userId: uid, eventKey: alert.eventKey },
      {
        $setOnInsert: {
          userId: uid,
          eventKey: alert.eventKey,
          severity: alert.severity,
          category: 'financial',
          alertType: alert.alertType,
          title: sanitizeText(alert.title).slice(0, 120),
          description: sanitizeText(alert.description).slice(0, 360),
          amountOrPct: alert.amountOrPct.slice(0, 60),
          period: alert.period.slice(0, 20),
          actionUrl: alert.actionUrl.slice(0, 160),
          active: true,
          resolvedAt: null,
          escalatedFrom: alert.escalatesKeys?.length ? alert.escalatesKeys[alert.escalatesKeys.length - 1] : null,
          requiresAcknowledgement: false, // Financial alerts never hijack critical security modal!
          read: false,
          acknowledged: false,
          // Suppress popup during quiet hours while still recording history & unread count!
          deliveredAsToast: quietActive
        }
      },
      { upsert: true, new: false }
    );

    if (!existing) emitted += 1;
  }

  return { emitted, resolved, formulaVersion: FORMULA_VERSION };
};
