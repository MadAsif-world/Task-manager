import { Router } from 'express';
import { body, param } from 'express-validator';
import taskController, { upload } from '../controllers/taskController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get all tasks in a project
router.get(
  '/projects/:projectId/tasks',
  validate([param('projectId').isUUID().withMessage('Valid project ID is required')]),
  taskController.getProjectTasks
);

// Create new task
router.post(
  '/projects/:projectId/tasks',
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

// Get task details
router.get(
  '/:id',
  validate([param('id').isUUID().withMessage('Valid task ID is required')]),
  taskController.getTask
);

// Update task
router.put(
  '/:id',
  validate([
    param('id').isUUID().withMessage('Valid task ID is required'),
    body('title').optional().notEmpty().withMessage('Task title cannot be empty'),
    body('description').optional(),
    body('status')
      .optional()
      .isIn(['todo', 'in_progress', 'review', 'done'])
      .withMessage('Invalid status'),
    body('priority')
      .optional()
      .isIn(['low', 'medium', 'high', 'urgent'])
      .withMessage('Invalid priority'),
    body('assigneeId').optional(),
    body('dueDate').optional(),
  ]),
  taskController.updateTask
);

// Delete task
router.delete(
  '/:id',
  validate([param('id').isUUID().withMessage('Valid task ID is required')]),
  taskController.deleteTask
);

// Add comment to task
router.post(
  '/:id/comments',
  validate([
    param('id').isUUID().withMessage('Valid task ID is required'),
    body('content').notEmpty().withMessage('Comment content is required'),
  ]),
  taskController.addComment
);

// Upload attachment to task
router.post(
  '/:id/attachments',
  validate([param('id').isUUID().withMessage('Valid task ID is required')]),
  upload.single('file'),
  taskController.uploadAttachment
);

// Get attachment download URL
router.get(
  '/:id/attachments/:attachmentId',
  validate([
    param('id').isUUID().withMessage('Valid task ID is required'),
    param('attachmentId').isUUID().withMessage('Valid attachment ID is required'),
  ]),
  taskController.getAttachmentUrl
);

export default router;
