import { Router } from 'express';
import healthRoutes from './health.routes.js';
import aiRoutes from './ai.routes.js';
import marketRoutes from './market.routes.js';
import reportRoutes from './report.routes.js';

const apiRouter = Router();

// Mount sub-routes under /api
apiRouter.use('/', healthRoutes);
apiRouter.use('/ai', aiRoutes);
apiRouter.use('/market', marketRoutes);
apiRouter.use('/reports', reportRoutes);

export default apiRouter;
