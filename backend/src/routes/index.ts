import { Router } from 'express';
import healthRoutes from './health.routes.js';
import aiRoutes from './ai.routes.js';
import marketRoutes from './market.routes.js';
import reportRoutes from './report.routes.js';
import securityRoutes from './security.routes.js';
import financialHealthRoutes from './financialHealth.routes.js';

const apiRouter = Router();

// Mount sub-routes under /api
apiRouter.use('/', healthRoutes);
apiRouter.use('/security', securityRoutes);
apiRouter.use('/ai', aiRoutes);
apiRouter.use('/market', marketRoutes);
apiRouter.use('/reports', reportRoutes);
apiRouter.use('/financial-health', financialHealthRoutes);

export default apiRouter;
