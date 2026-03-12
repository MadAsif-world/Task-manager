import { Router } from 'express';
import { body, param } from 'express-validator';
import projectController from '../controllers/projectController';
import taskController from '../controllers/taskController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get all tasks in a project
router.get(
  '/:projectId/tasks',
  validate([param('projectId').isUUID().withMessage('Valid project ID is required')]),
  taskController.getProjectTasks
);

// Create new task in a project
router.post(
  '/:projectId/tasks',
  validate([
    param('projectId').isUUID().withMessage('Valid project ID is required'),
    body('title').notEmpty().withMessage('Task title is required'),
    body('description').optional(),
    body('status')
      .optional()
      .isIn(['todo', 'in_progress', 'review', 'done'])
      .withMessage('Invalid status'),
    body('priority')
      .optional()
      .isIn(['low', 'medium', 'high', 'urgent'])
      .withMessage('Invalid priority'),
    body('assigneeId').optional().isUUID().withMessage('Valid assignee ID is required'),
    body('dueDate').optional().isISO8601().withMessage('Valid due date is required'),
  ]),
  taskController.createTask
);

// Get project details
router.get(
  '/:id',
  validate([param('id').isUUID().withMessage('Valid project ID is required')]),
  projectController.getProject
);

// Update project
router.put(
  '/:id',
  validate([
    param('id').isUUID().withMessage('Valid project ID is required'),
    body('name').optional().notEmpty().withMessage('Project name cannot be empty'),
    body('description').optional(),
    body('status')
      .optional()
      .isIn(['active', 'archived', 'completed'])
      .withMessage('Invalid status'),
    body('startDate').optional().isISO8601().withMessage('Valid start date is required'),
    body('endDate').optional().isISO8601().withMessage('Valid end date is required'),
  ]),
  projectController.updateProject
);

// Delete project
router.delete(
  '/:id',
  validate([param('id').isUUID().withMessage('Valid project ID is required')]),
  projectController.deleteProject
);

export default router;
