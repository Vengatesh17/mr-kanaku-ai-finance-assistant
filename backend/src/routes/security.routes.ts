import { Router } from 'express';
import { requireAuthUser } from '../middleware/auth.middleware.js';
import {
  approveAiActionHandler,
  getAiPermissionsHandler,
  getNotificationPrefs,
  getPendingAiActionsHandler,
  listLoginHistory,
  listNotifications,
  listPendingToasts,
  listSessions,
  proposeAiActionHandler,
  readAllNotifications,
  readNotification,
  rejectAiActionHandler,
  revokeSession,
  updateAiPermissionsHandler,
  updateNotificationPrefs
} from '../controllers/security.controller.js';

const router = Router();

// All security endpoints require a valid verified session
router.use(requireAuthUser);

// Sessions
router.get('/sessions', listSessions);
router.delete('/sessions/:id', revokeSession);

// Audit & Login History
router.get('/login-history', listLoginHistory);

// Security Notifications
router.get('/notifications', listNotifications);
router.get('/notifications/pending-toasts', listPendingToasts);
router.patch('/notifications/read-all', readAllNotifications);
router.patch('/notifications/:id/read', readNotification);
router.get('/notification-preferences', getNotificationPrefs);
router.patch('/notification-preferences', updateNotificationPrefs);

// AI Permissions & Approval Workflow
router.get('/ai-permissions', getAiPermissionsHandler);
router.patch('/ai-permissions', updateAiPermissionsHandler);
router.get('/ai-actions/pending', getPendingAiActionsHandler);
router.post('/ai-actions/propose', proposeAiActionHandler);
router.post('/ai-actions/:actionId/approve', approveAiActionHandler);
router.post('/ai-actions/:actionId/reject', rejectAiActionHandler);

export default router;
