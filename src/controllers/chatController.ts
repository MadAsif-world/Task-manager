import { Request, Response, NextFunction } from 'express';
import chatService from '../services/chatService';

interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
  };
}

class ChatController {
  // Get or create project channel
  async getProjectChannel(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { projectId } = req.params;
      const userId = req.user!.id;

      const channel = await chatService.getOrCreateProjectChannel(projectId, userId);

      res.json({
        success: true,
        data: channel,
      });
    } catch (error) {
      next(error);
    }
  }

  // Get all channels for a project
  async getProjectChannels(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { projectId } = req.params;

      const channels = await chatService.getProjectChannels(projectId);

      res.json({
        success: true,
        data: channels,
      });
    } catch (error) {
      next(error);
    }
  }

  // Get messages for a channel
  async getChannelMessages(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { channelId } = req.params;
      const { cursor, limit } = req.query;
      const userId = req.user!.id;

      const result = await chatService.getChannelMessages(
        channelId,
        userId,
        cursor as string | undefined,
        limit ? parseInt(limit as string) : 50
      );

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  // Send a message
  async sendMessage(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { channelId } = req.params;
      const { content } = req.body;
      const userId = req.user!.id;

      const message = await chatService.sendMessage(channelId, userId, content);

      res.status(201).json({
        success: true,
        data: message,
      });
    } catch (error) {
      next(error);
    }
  }

  // Edit a message
  async editMessage(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { messageId } = req.params;
      const { content } = req.body;
      const userId = req.user!.id;

      const message = await chatService.editMessage(messageId, userId, content);

      res.json({
        success: true,
        data: message,
      });
    } catch (error) {
      next(error);
    }
  }

  // Delete a message
  async deleteMessage(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { messageId } = req.params;
      const userId = req.user!.id;

      await chatService.deleteMessage(messageId, userId);

      res.json({
        success: true,
        message: 'Message deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  // Mark channel as read
  async markAsRead(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { channelId } = req.params;
      const userId = req.user!.id;

      await chatService.markAsRead(channelId, userId);

      res.json({
        success: true,
        message: 'Channel marked as read',
      });
    } catch (error) {
      next(error);
    }
  }

  // Get unread counts
  async getUnreadCounts(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;

      const counts = await chatService.getUnreadCounts(userId);

      res.json({
        success: true,
        data: counts,
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new ChatController();
