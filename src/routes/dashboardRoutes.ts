import { Router } from 'express';
import dashboardController from '../controllers/dashboardController';
import { authenticate } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get user's assigned tasks
router.get('/tasks', dashboardController.getMyTasks);

// Get user's dashboard statistics
router.get('/stats', dashboardController.getStats);

// Get upcoming tasks
router.get('/upcoming', dashboardController.getUpcomingTasks);

export default router;
