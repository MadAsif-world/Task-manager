import { Router } from 'express';
import { body, param, query } from 'express-validator';
import chatController from '../controllers/chatController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get or create project channel
router.get(
  '/projects/:projectId/channel',
  validate([param('projectId').isUUID().withMessage('Valid project ID is required')]),
  chatController.getProjectChannel
);

// Get all channels for a project
router.get(
  '/projects/:projectId/channels',
  validate([param('projectId').isUUID().withMessage('Valid project ID is required')]),
  chatController.getProjectChannels
);

// Get messages for a channel
router.get(
  '/channels/:channelId/messages',
  validate([
    param('channelId').isUUID().withMessage('Valid channel ID is required'),
    query('cursor').optional().isUUID().withMessage('Valid cursor is required'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  ]),
  chatController.getChannelMessages
);

// Send a message
router.post(
  '/channels/:channelId/messages',
  validate([
    param('channelId').isUUID().withMessage('Valid channel ID is required'),
    body('content').notEmpty().withMessage('Message content is required'),
  ]),
  chatController.sendMessage
);

// Edit a message
router.put(
  '/messages/:messageId',
  validate([
    param('messageId').isUUID().withMessage('Valid message ID is required'),
    body('content').notEmpty().withMessage('Message content is required'),
  ]),
  chatController.editMessage
);

// Delete a message
router.delete(
  '/messages/:messageId',
  validate([param('messageId').isUUID().withMessage('Valid message ID is required')]),
  chatController.deleteMessage
);

// Mark channel as read
router.post(
  '/channels/:channelId/read',
  validate([param('channelId').isUUID().withMessage('Valid channel ID is required')]),
  chatController.markAsRead
);

// Get unread counts
router.get('/unread', chatController.getUnreadCounts);

export default router;
