import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import prisma from '../config/database';

export class DashboardController {
  // Get user's assigned tasks
  async getMyTasks(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.userId!;
      const { status } = req.query;

      const where: any = { assigneeId: userId };
      if (status) {
        where.status = status;
      }

      const tasks = await prisma.task.findMany({
        where,
        include: {
          project: {
            select: {
              id: true,
              name: true,
              team: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          _count: {
            select: {
              comments: true,
              attachments: true,
            },
          },
        },
        orderBy: [{ dueDate: 'asc' }, { priority: 'desc' }],
      });

      // Group tasks by status
      const groupedTasks = {
        todo: tasks.filter((t: { status: string }) => t.status === 'todo'),
        in_progress: tasks.filter((t: { status: string }) => t.status === 'in_progress'),
        review: tasks.filter((t: { status: string }) => t.status === 'review'),
        done: tasks.filter((t: { status: string }) => t.status === 'done'),
      };

      res.json({
        success: true,
        data: {
          tasks,
          groupedTasks,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  // Get user's dashboard statistics
  async getStats(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.userId!;

      // Get task counts by status
      const taskStats = await prisma.task.groupBy({
        by: ['status'],
        where: { assigneeId: userId },
        _count: true,
      });

      // Get total tasks assigned
      const totalTasks = await prisma.task.count({
        where: { assigneeId: userId },
      });

      // Get overdue tasks
      const overdueTasks = await prisma.task.count({
        where: {
          assigneeId: userId,
          dueDate: {
            lt: new Date(),
          },
          status: {
            not: 'done',
          },
        },
      });

      // Get tasks due this week
      const today = new Date();
      const nextWeek = new Date(today);
      nextWeek.setDate(nextWeek.getDate() + 7);

      const tasksDueThisWeek = await prisma.task.count({
        where: {
          assigneeId: userId,
          dueDate: {
            gte: today,
            lte: nextWeek,
          },
          status: {
            not: 'done',
          },
        },
      });

      // Get recent activities
      const recentActivities = await prisma.activity.findMany({
        where: {
          OR: [
            { userId },
            {
              task: {
                assigneeId: userId,
              },
            },
          ],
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
          task: {
            select: {
              id: true,
              title: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
        take: 10,
      });

      // Get team memberships
      const teams = await prisma.teamMember.count({
        where: { userId },
      });

      res.json({
        success: true,
        data: {
          totalTasks,
          overdueTasks,
          tasksDueThisWeek,
          tasksByStatus: taskStats.reduce((acc: Record<string, number>, curr: { status: string; _count: number }) => {
            acc[curr.status] = curr._count;
            return acc;
          }, {} as Record<string, number>),
          teams,
          recentActivities,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  // Get upcoming tasks (with due dates)
  async getUpcomingTasks(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.userId!;

      const tasks = await prisma.task.findMany({
        where: {
          assigneeId: userId,
          dueDate: {
            not: null,
          },
          status: {
            not: 'done',
          },
        },
        include: {
          project: {
            select: {
              id: true,
              name: true,
              team: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
        orderBy: {
          dueDate: 'asc',
        },
        take: 20,
      });

      res.json({
        success: true,
        data: tasks,
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new DashboardController();
