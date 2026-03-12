import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import prisma from '../config/database';
import { NotFoundError } from '../utils/errors';
import storageService from '../services/storageService';
import multer from 'multer';

const upload = multer({ storage: multer.memoryStorage() });

export class TaskController {
  // Get all tasks in a project
  async getProjectTasks(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { projectId } = req.params;
      const { status, assigneeId } = req.query;

      const where: any = { projectId };
      if (status) where.status = status;
      if (assigneeId) where.assigneeId = assigneeId;

      const tasks = await prisma.task.findMany({
        where,
        include: {
          assignee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatar: true,
            },
          },
          createdBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          _count: {
            select: {
              comments: true,
              attachments: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      res.json({
        success: true,
        data: tasks,
      });
    } catch (error) {
      next(error);
    }
  }

  // Create a new task
  async createTask(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { projectId } = req.params;
      const { title, description, status, priority, assigneeId, dueDate } = req.body;

      const task = await prisma.task.create({
        data: {
          projectId,
          title,
          description,
          status: status || 'todo',
          priority: priority || 'medium',
          assigneeId,
          createdById: req.userId!,
          dueDate: dueDate ? new Date(dueDate) : null,
        },
        include: {
          assignee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatar: true,
            },
          },
        },
      });

      // Log activity
      await prisma.activity.create({
        data: {
          userId: req.userId!,
          taskId: task.id,
          action: 'created',
          entityType: 'task',
          metadata: { taskTitle: task.title },
        },
      });

      res.status(201).json({
        success: true,
        data: task,
      });
    } catch (error) {
      next(error);
    }
  }

  // Get task details
  async getTask(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;

      const task = await prisma.task.findUnique({
        where: { id },
        include: {
          project: {
            select: {
              id: true,
              name: true,
              teamId: true,
            },
          },
          assignee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              avatar: true,
            },
          },
          createdBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          comments: {
            include: {
              user: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  avatar: true,
                },
              },
            },
            orderBy: {
              createdAt: 'desc',
            },
          },
          attachments: true,
        },
      });

      if (!task) {
        throw new NotFoundError('Task not found');
      }

      res.json({
        success: true,
        data: task,
      });
    } catch (error) {
      next(error);
    }
  }

  // Update task
  async updateTask(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { title, description, status, priority, assigneeId, dueDate } = req.body;

      const updateData: any = {};
      if (title) updateData.title = title;
      if (description !== undefined) updateData.description = description;
      if (status) {
        updateData.status = status;
        if (status === 'done') {
          updateData.completedAt = new Date();
        }
      }
      if (priority) updateData.priority = priority;
      if (assigneeId !== undefined) updateData.assigneeId = assigneeId;
      if (dueDate !== undefined)
        updateData.dueDate = dueDate ? new Date(dueDate) : null;

      const task = await prisma.task.update({
        where: { id },
        data: updateData,
        include: {
          assignee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatar: true,
            },
          },
        },
      });

      // Log activity
      await prisma.activity.create({
        data: {
          userId: req.userId!,
          taskId: task.id,
          action: 'updated',
          entityType: 'task',
          metadata: { changes: updateData },
        },
      });

      res.json({
        success: true,
        data: task,
      });
    } catch (error) {
      next(error);
    }
  }

  // Delete task
  async deleteTask(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;

      const task = await prisma.task.findUnique({
        where: { id },
        select: { title: true },
      });

      await prisma.task.delete({
        where: { id },
      });

      // Log activity
      await prisma.activity.create({
        data: {
          userId: req.userId!,
          action: 'deleted',
          entityType: 'task',
          metadata: { taskId: id, taskTitle: task?.title },
        },
      });

      res.json({
        success: true,
        message: 'Task deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  // Add comment to task
  async addComment(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { content } = req.body;

      const comment = await prisma.comment.create({
        data: {
          taskId: id,
          userId: req.userId!,
          content,
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatar: true,
            },
          },
        },
      });

      // Log activity
      await prisma.activity.create({
        data: {
          userId: req.userId!,
          taskId: id,
          action: 'commented',
          entityType: 'comment',
        },
      });

      res.status(201).json({
        success: true,
        data: comment,
      });
    } catch (error) {
      next(error);
    }
  }

  // Upload attachment to task
  async uploadAttachment(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const file = req.file;

      if (!file) {
        throw new Error('No file provided');
      }

      // Get task to find team
      const task = await prisma.task.findUnique({
        where: { id },
        include: {
          project: {
            select: { teamId: true },
          },
        },
      });

      if (!task) {
        throw new NotFoundError('Task not found');
      }

      // Upload file to storage
      const { storageKey, fileSize } = await storageService.uploadFile(
        task.project.teamId,
        file
      );

      // Create attachment record
      const attachment = await prisma.attachment.create({
        data: {
          taskId: id,
          fileName: file.originalname,
          fileSize: BigInt(fileSize),
          mimeType: file.mimetype,
          storageKey,
        },
      });

      // Log activity
      await prisma.activity.create({
        data: {
          userId: req.userId!,
          taskId: id,
          action: 'attached_file',
          entityType: 'attachment',
          metadata: { fileName: file.originalname },
        },
      });

      res.status(201).json({
        success: true,
        data: attachment,
      });
    } catch (error) {
      next(error);
    }
  }

  // Get attachment download URL
  async getAttachmentUrl(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id, attachmentId } = req.params;

      const attachment = await prisma.attachment.findUnique({
        where: { id: attachmentId },
      });

      if (!attachment || attachment.taskId !== id) {
        throw new NotFoundError('Attachment not found');
      }

      const url = await storageService.getFileUrl(attachment.storageKey);

      res.json({
        success: true,
        data: { url },
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new TaskController();
export { upload };
