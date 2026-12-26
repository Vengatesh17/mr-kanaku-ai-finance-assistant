import { Router } from 'express';
import healthRoutes from './health.routes.js';
import aiRoutes from './ai.routes.js';
import marketRoutes from './market.routes.js';
import reportRoutes from './report.routes.js';
import securityRoutes from './security.routes.js';

const apiRouter = Router();

// Mount sub-routes under /api
apiRouter.use('/', healthRoutes);
apiRouter.use('/security', securityRoutes);
apiRouter.use('/ai', aiRoutes);
apiRouter.use('/market', marketRoutes);
apiRouter.use('/reports', reportRoutes);

export default apiRouter;
