import crypto from 'crypto';
import { Request } from 'express';
import { z } from 'zod';
import {
  AiActionType,
  AiPendingAction,
  Budget,
  Goal,
  Transaction,
  User
} from '../models/index.js';
import { sha256 } from '../utils/security.util.js';
import { createSecurityNotification, recordAuditLog } from './security.service.js';
import { evaluateAndPersistFinancialAlertsForUser } from './financialAlert.service.js';

export class AiActionError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export const AI_PERMITTED_READ_ACTIONS = [
  'analyze_income',
  'analyze_expenses',
  'generate_insights',
  'recommend_budget',
  'explain_savings',
  'generate_reports',
  'analyze_goals'
] as const;

export const AI_CONFIRMATION_REQUIRED_ACTIONS: AiActionType[] = [
  'create_transaction',
  'update_transaction',
  'delete_transaction',
  'apply_budget',
  'replace_budget',
  'update_goal'
];

export const AI_ALWAYS_BLOCKED_ACTIONS = [
  'access_other_users_data',
  'read_passwords_or_tokens',
  'read_api_keys_or_env',
  'modify_security_settings',
  'disable_security_protections',
  'execute_system_commands',
  'unrestricted_database_queries',
  'modify_source_code',
  'automatic_money_transfer',
  'unauthorized_external_operations'
] as const;

const createTxSchema = z.object({
  type: z.enum(['income', 'expense']),
  amount: z.number().finite().positive().max(100_000_000),
  category: z.string().trim().min(1).max(80),
  description: z.string().trim().max(240).default(''),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});

const budgetCategorySchema = z.object({
  id: z.string().trim().min(1).max(60),
  name: z.string().trim().min(1).max(80),
  budget: z.number().finite().min(0).max(100_000_000),
  planned: z.number().finite().min(0).max(100_000_000).default(0),
  color: z.string().trim().max(30).default('#D4AF37'),
  icon: z.string().trim().max(40).default('Layers')
});

const applyBudgetSchema = z.object({
  yearMonth: z.string().regex(/^\d{4}-\d{2}$/),
  monthlyIncome: z.number().finite().min(0).max(100_000_000),
  categories: z.array(budgetCategorySchema).min(1).max(30)
});

const updateGoalSchema = z.object({
  goalId: z.string().trim().min(1).max(120),
  name: z.string().trim().min(1).max(120).optional(),
  targetAmount: z.number().finite().positive().max(500_000_000).optional(),
  currentAmount: z.number().finite().min(0).max(500_000_000).optional(),
  targetDate: z.string().trim().max(20).optional()
});

const computePayloadHash = (
  userId: string,
  actionType: AiActionType,
  proposedValues: Record<string, any>,
  recordVersion: string
) => sha256(JSON.stringify({ userId, actionType, proposedValues, recordVersion }));

export const proposeAiAction = async (
  userId: string,
  input: {
    actionType: string;
    title?: string;
    description?: string;
    explanation?: string;
    proposedValues: Record<string, any>;
  },
  req?: Request
) => {
  const uid = userId.trim().toLowerCase();
  const actionType = input.actionType as AiActionType;

  if (!AI_CONFIRMATION_REQUIRED_ACTIONS.includes(actionType)) {
    await recordAuditLog({
      userId: uid,
      eventType: 'AI_ACTION_BLOCKED',
      result: 'blocked',
      message: `Disallowed AI action type blocked: ${String(input.actionType).slice(0, 60)}.`,
      req
    });
    throw new AiActionError('Requested AI action is not permitted.', 403);
  }

  let validatedProposed: Record<string, any>;
  let currentValues: Record<string, any> | null = null;
  let recordVersion = 'new';

  if (actionType === 'create_transaction') {
    validatedProposed = createTxSchema.parse(input.proposedValues);
  } else if (actionType === 'update_transaction') {
    const id = String(input.proposedValues?.transactionId || '').trim();
    if (!id) throw new AiActionError('transactionId is required.', 400);
    const existing = await Transaction.findOne({ userId: uid, $or: [{ clientId: id }, ...(id.match(/^[a-f\d]{24}$/i) ? [{ _id: id }] : [])] }).lean();
    if (!existing) throw new AiActionError('Transaction not found for this user.', 404);
    currentValues = {
      type: existing.type,
      amount: existing.amount,
      category: existing.category,
      description: existing.description,
      date: existing.date
    };
    recordVersion = String(existing.updatedAt?.getTime?.() || existing.date);
    const fields = createTxSchema.parse({
      type: input.proposedValues.type ?? existing.type,
      amount: Number(input.proposedValues.amount ?? existing.amount),
      category: input.proposedValues.category ?? existing.category,
      description: input.proposedValues.description ?? existing.description,
      date: input.proposedValues.date ?? existing.date
    });
    validatedProposed = { transactionId: id, ...fields };
  } else if (actionType === 'delete_transaction') {
    const id = String(input.proposedValues?.transactionId || '').trim();
    if (!id) throw new AiActionError('transactionId is required.', 400);
    const existing = await Transaction.findOne({ userId: uid, $or: [{ clientId: id }, ...(id.match(/^[a-f\d]{24}$/i) ? [{ _id: id }] : [])] }).lean();
    if (!existing) throw new AiActionError('Transaction not found for this user.', 404);
    currentValues = {
      type: existing.type,
      amount: existing.amount,
      category: existing.category,
      description: existing.description,
      date: existing.date
    };
    recordVersion = String(existing.updatedAt?.getTime?.() || existing.date);
    validatedProposed = { transactionId: id };
  } else if (actionType === 'apply_budget' || actionType === 'replace_budget') {
    validatedProposed = applyBudgetSchema.parse(input.proposedValues);
    const existing = await Budget.findOne({ userId: uid, yearMonth: validatedProposed.yearMonth }).lean();
    if (existing) {
      currentValues = {
        yearMonth: existing.yearMonth,
        monthlyIncome: existing.monthlyIncome,
        categories: existing.categories
      };
      recordVersion = String(existing.updatedAt?.getTime?.() || existing.yearMonth);
    }
  } else {
    validatedProposed = updateGoalSchema.parse(input.proposedValues);
    const existing = await Goal.findOne({
      userId: uid,
      $or: [
        { clientId: validatedProposed.goalId },
        ...(String(validatedProposed.goalId).match(/^[a-f\d]{24}$/i) ? [{ _id: validatedProposed.goalId }] : [])
      ]
    }).lean();
    if (!existing) throw new AiActionError('Goal not found for this user.', 404);
    currentValues = {
      name: existing.name,
      targetAmount: existing.targetAmount,
      currentAmount: existing.currentAmount,
      targetDate: existing.targetDate
    };
    recordVersion = String(existing.updatedAt?.getTime?.() || existing.name);
  }

  const actionId = `aiact_${crypto.randomBytes(12).toString('hex')}`;
  const payloadHash = computePayloadHash(uid, actionType, validatedProposed, recordVersion);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  const created = await AiPendingAction.create({
    actionId,
    userId: uid,
    actionType,
    title: String(input.title || 'AI Financial Action').slice(0, 140),
    description: String(input.description || 'Review and approve the proposed financial change.').slice(0, 400),
    explanation: String(input.explanation || '').slice(0, 500),
    currentValues,
    proposedValues: validatedProposed,
    payloadHash,
    recordVersion,
    status: 'pending',
    expiresAt
  });

  await recordAuditLog({
    userId: uid,
    eventType: 'AI_ACTION_PROPOSED',
    result: 'pending',
    message: `AI proposed action ${actionType} awaiting user confirmation.`,
    req
  });

  await createSecurityNotification({
    userId: uid,
    severity: 'warning',
    category: 'ai',
    title: 'AI Action Requires Approval',
    description: `Review and approve or reject: ${created.title}.`,
    eventKey: `ai_pending:${actionId}`
  });

  return {
    actionId: created.actionId,
    actionType: created.actionType,
    title: created.title,
    description: created.description,
    explanation: created.explanation,
    currentValues: created.currentValues,
    proposedValues: created.proposedValues,
    expiresAt: created.expiresAt,
    status: created.status
  };
};

export const listPendingAiActions = async (userId: string) => {
  const uid = userId.trim().toLowerCase();
  const actions = await AiPendingAction.find({
    userId: uid,
    status: 'pending',
    expiresAt: { $gt: new Date() }
  })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  return actions.map((a) => ({
    actionId: a.actionId,
    actionType: a.actionType,
    title: a.title,
    description: a.description,
    explanation: a.explanation,
    currentValues: a.currentValues,
    proposedValues: a.proposedValues,
    expiresAt: a.expiresAt,
    status: a.status
  }));
};

export const approveAndExecuteAiAction = async (userId: string, actionId: string, req?: Request) => {
  const uid = userId.trim().toLowerCase();
  const now = new Date();

  // Atomically claim pending action (prevents replay / duplicate execution!)
  const action = await AiPendingAction.findOneAndUpdate(
    {
      actionId,
      userId: uid,
      status: 'pending',
      expiresAt: { $gt: now }
    },
    { $set: { status: 'approved' } },
    { new: true }
  );

  if (!action) {
    throw new AiActionError('Approval request not found, expired, or already processed.', 409);
  }

  // Verify payload hash integrity
  const expectedHash = computePayloadHash(uid, action.actionType, action.proposedValues, action.recordVersion);
  if (action.payloadHash !== expectedHash) {
    action.status = 'rejected';
    await action.save();
    throw new AiActionError('Action payload integrity check failed. Please request a fresh proposal.', 409);
  }

  try {
    let resultData: any = null;

    if (action.actionType === 'create_transaction') {
      const parsed = createTxSchema.parse(action.proposedValues);
      const tx = await Transaction.create({
        userId: uid,
        clientId: `tx_ai_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        ...parsed,
        source: 'api'
      });
      resultData = { id: tx.clientId || String(tx._id), ...parsed };
    } else if (action.actionType === 'update_transaction') {
      const { transactionId, ...fields } = action.proposedValues;
      const existing = await Transaction.findOne({
        userId: uid,
        $or: [{ clientId: transactionId }, ...(String(transactionId).match(/^[a-f\d]{24}$/i) ? [{ _id: transactionId }] : [])]
      });
      if (!existing) throw new AiActionError('Target transaction no longer exists.', 409);
      const currentVer = String(existing.updatedAt?.getTime?.() || existing.date);
      if (currentVer !== action.recordVersion) {
        throw new AiActionError('Transaction changed since approval was requested. Please re-approve.', 409);
      }
      Object.assign(existing, createTxSchema.parse(fields));
      await existing.save();
      resultData = { id: existing.clientId || String(existing._id) };
    } else if (action.actionType === 'delete_transaction') {
      const { transactionId } = action.proposedValues;
      const deleted = await Transaction.findOneAndDelete({
        userId: uid,
        $or: [{ clientId: transactionId }, ...(String(transactionId).match(/^[a-f\d]{24}$/i) ? [{ _id: transactionId }] : [])]
      });
      if (!deleted) throw new AiActionError('Target transaction no longer exists.', 404);
      resultData = { deletedId: transactionId };
    } else if (action.actionType === 'apply_budget' || action.actionType === 'replace_budget') {
      const parsed = applyBudgetSchema.parse(action.proposedValues);
      const saved = await Budget.findOneAndUpdate(
        { userId: uid, yearMonth: parsed.yearMonth },
        { $set: { ...parsed, userId: uid, source: 'api' } },
        { upsert: true, new: true }
      ).lean();
      resultData = { yearMonth: saved?.yearMonth, monthlyIncome: saved?.monthlyIncome };
    } else if (action.actionType === 'update_goal') {
      const parsed = updateGoalSchema.parse(action.proposedValues);
      const existing = await Goal.findOne({
        userId: uid,
        $or: [{ clientId: parsed.goalId }, ...(String(parsed.goalId).match(/^[a-f\d]{24}$/i) ? [{ _id: parsed.goalId }] : [])]
      });
      if (!existing) throw new AiActionError('Target goal no longer exists.', 404);
      if (parsed.name !== undefined) existing.name = parsed.name;
      if (parsed.targetAmount !== undefined) existing.targetAmount = parsed.targetAmount;
      if (parsed.currentAmount !== undefined) existing.currentAmount = parsed.currentAmount;
      if (parsed.targetDate !== undefined) existing.targetDate = parsed.targetDate;
      await existing.save();
      resultData = { id: existing.clientId || String(existing._id) };
    }

    action.status = 'executed';
    action.executedAt = new Date();
    await action.save();

    await recordAuditLog({
      userId: uid,
      eventType: 'AI_ACTION_APPROVED',
      result: 'success',
      message: `Approved and executed AI action: ${action.actionType}.`,
      req
    });

    await createSecurityNotification({
      userId: uid,
      severity: 'success',
      category: 'ai',
      title: 'AI Action Executed',
      description: `Your approved change "${action.title}" was completed safely.`
    });

    // Event-driven financial alert evaluation strictly after committed AI mutation
    evaluateAndPersistFinancialAlertsForUser(uid, { force: true }).catch(() => {});

    return { executed: true, actionType: action.actionType, result: resultData };
  } catch (err) {
    action.status = 'rejected';
    await action.save();
    throw err;
  }
};

export const rejectAiAction = async (userId: string, actionId: string, req?: Request) => {
  const uid = userId.trim().toLowerCase();
  const action = await AiPendingAction.findOneAndUpdate(
    { actionId, userId: uid, status: 'pending' },
    { $set: { status: 'rejected' } },
    { new: true }
  ).lean();

  if (!action) {
    throw new AiActionError('Pending action not found or already resolved.', 404);
  }

  await recordAuditLog({
    userId: uid,
    eventType: 'AI_ACTION_REJECTED',
    result: 'blocked',
    message: `User rejected AI action: ${action.actionType}.`,
    req
  });

  return { rejected: true, actionId };
};

export const updateAiPermissions = async (
  userId: string,
  patch: Partial<{
    allowReadAnalysis: boolean;
    allowBudgetSuggestions: boolean;
    allowGoalAnalysis: boolean;
    allowReportGeneration: boolean;
  }>,
  req?: Request
) => {
  const uid = userId.trim().toLowerCase();
  const allowedKeys = [
    'allowReadAnalysis',
    'allowBudgetSuggestions',
    'allowGoalAnalysis',
    'allowReportGeneration'
  ] as const;

  const updateSet: Record<string, boolean> = {};
  for (const key of allowedKeys) {
    if (typeof patch[key] === 'boolean') {
      updateSet[`aiPermissions.${key}`] = patch[key] as boolean;
    }
  }

  const user = await User.findOneAndUpdate(
    { email: uid },
    { $set: updateSet },
    { new: true }
  ).select('aiPermissions').lean();

  if (!user) throw new AiActionError('User not found.', 404);

  await recordAuditLog({
    userId: uid,
    eventType: 'AI_PERMISSION_CHANGED',
    result: 'success',
    message: 'AI read/advisor permissions updated by user.',
    req
  });

  await createSecurityNotification({
    userId: uid,
    severity: 'info',
    category: 'ai',
    title: 'AI Permissions Updated',
    description: 'Your Gemini AI advisor permissions were updated. Permanently blocked operations remain disabled.'
  });

  return user.aiPermissions;
};
