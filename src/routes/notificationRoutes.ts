import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import notificationController from '../controllers/notificationController';

const router = Router();

router.use(authenticate);

router.get('/', notificationController.getNotifications.bind(notificationController));
router.get('/unread-count', notificationController.getUnreadCount.bind(notificationController));
router.put('/read-all', notificationController.markAllAsRead.bind(notificationController));
router.put('/:id/read', notificationController.markAsRead.bind(notificationController));
router.delete('/:id', notificationController.deleteNotification.bind(notificationController));
router.get('/preferences', notificationController.getPreferences.bind(notificationController));
router.put('/preferences', notificationController.updatePreferences.bind(notificationController));

export default router;
