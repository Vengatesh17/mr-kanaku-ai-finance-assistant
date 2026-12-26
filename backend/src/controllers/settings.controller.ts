import { Response } from 'express';
import { ZodError } from 'zod';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';
import {
  getNotificationSettingsForUser,
  resetNotificationSettingsForUser,
  SettingsValidationError,
  updateNotificationSettingsForUser
} from '../services/settings.service.js';

function handleErr(res: Response, error: unknown, fallback: string) {
  if (error instanceof SettingsValidationError) {
    return res.status(error.statusCode).json({ success: false, message: error.message });
  }
  if (error instanceof ZodError) {
    const first = error.issues[0];
    return res.status(400).json({
      success: false,
      message: first?.message || 'Invalid notification settings payload.',
      issues: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
    });
  }
  console.error('Settings controller error:', error instanceof Error ? error.message : 'Unexpected error');
  return res.status(500).json({ success: false, message: fallback });
}

export const getNotificationSettings = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const data = await getNotificationSettingsForUser(req.authUser!.id);
    return res.json({ success: true, ...data });
  } catch (error) {
    return handleErr(res, error, 'Failed to load notification preferences.');
  }
};

export const patchNotificationSettings = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const data = await updateNotificationSettingsForUser(
      req.authUser!.id,
      req.authUser!.userId,
      req.body,
      req
    );
    return res.json({ success: true, message: 'Notification preferences saved.', ...data });
  } catch (error) {
    return handleErr(res, error, 'Failed to save notification preferences.');
  }
};

export const resetNotificationSettings = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const data = await resetNotificationSettingsForUser(
      req.authUser!.id,
      req.authUser!.userId,
      req
    );
    return res.json({
      success: true,
      message: 'Financial preferences reset to defaults. Security settings were not changed.',
      ...data
    });
  } catch (error) {
    return handleErr(res, error, 'Failed to reset notification preferences.');
  }
};
