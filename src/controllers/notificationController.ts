import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import notificationService from '../services/notificationService';

export class NotificationController {
  async getNotifications(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.userId!;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;

      const result = await notificationService.getUserNotifications(userId, page, limit);

      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async getUnreadCount(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const count = await notificationService.getUnreadCount(req.userId!);
      res.json({ success: true, data: { count } });
    } catch (error) {
      next(error);
    }
  }

  async markAsRead(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      await notificationService.markAsRead(req.params.id, req.userId!);
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }

  async markAllAsRead(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      await notificationService.markAllAsRead(req.userId!);
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }

  async deleteNotification(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      await notificationService.deleteNotification(req.params.id, req.userId!);
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }

  async getPreferences(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const prefs = await notificationService.getUserPreferences(req.userId!);
      res.json({ success: true, data: prefs });
    } catch (error) {
      next(error);
    }
  }

  async updatePreferences(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { emailEnabled, taskAssigned, commentsEnabled, dueDateReminder, chatMessages } = req.body;
      const prefs = await notificationService.updatePreferences(req.userId!, {
        emailEnabled,
        taskAssigned,
        commentsEnabled,
        dueDateReminder,
        chatMessages,
      });
      res.json({ success: true, data: prefs });
    } catch (error) {
      next(error);
    }
  }
}

export default new NotificationController();
