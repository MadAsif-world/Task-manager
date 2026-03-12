import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import analyticsController from '../controllers/analyticsController';

const router = Router();

router.use(authenticate);

router.get('/teams/:teamId/analytics', analyticsController.getTeamAnalytics.bind(analyticsController));
router.get('/projects/:projectId/analytics', analyticsController.getProjectAnalytics.bind(analyticsController));

export default router;
