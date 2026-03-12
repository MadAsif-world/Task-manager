import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import prisma from '../config/database';
import { NotFoundError } from '../utils/errors';

export class AnalyticsController {
  // GET /api/teams/:teamId/analytics
  async getTeamAnalytics(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { teamId } = req.params;
      const { days = '30' } = req.query;
      const daysNum = parseInt(days as string, 10);
      const since = new Date();
      since.setDate(since.getDate() - daysNum);

      const team = await prisma.team.findUnique({
        where: { id: teamId },
        include: { projects: { select: { id: true } } },
      });
      if (!team) throw new NotFoundError('Team not found');

      const projectIds = team.projects.map((p: { id: string }) => p.id);

      const [
        totalProjects,
        activeProjects,
        tasksByStatus,
        completedInRange,
        memberProductivity,
        tasksByPriority,
      ] = await Promise.all([
        prisma.project.count({ where: { teamId } }),
        prisma.project.count({ where: { teamId, status: 'active' } }),
        prisma.task.groupBy({
          by: ['status'],
          where: { projectId: { in: projectIds } },
          _count: { _all: true },
        }),
        prisma.task.count({
          where: {
            projectId: { in: projectIds },
            status: 'done',
            completedAt: { gte: since },
          },
        }),
        prisma.task.groupBy({
          by: ['assigneeId'],
          where: {
            projectId: { in: projectIds },
            status: 'done',
            completedAt: { gte: since },
            assigneeId: { not: null },
          },
          _count: { _all: true },
        }),
        prisma.task.groupBy({
          by: ['priority'],
          where: { projectId: { in: projectIds } },
          _count: { _all: true },
        }),
      ]);

      // Enrich member productivity with user info
      const assigneeIds = memberProductivity
        .map((m: { assigneeId: string | null; _count: { _all: number } }) => m.assigneeId)
        .filter(Boolean) as string[];

      const users = await prisma.user.findMany({
        where: { id: { in: assigneeIds } },
        select: { id: true, firstName: true, lastName: true, avatar: true },
      });
      const userMap = Object.fromEntries(users.map((u: { id: string; firstName: string; lastName: string; avatar: string | null }) => [u.id, u]));

      const productivity = memberProductivity.map((m: { assigneeId: string | null; _count: { _all: number } }) => ({
        user: userMap[m.assigneeId!] || null,
        tasksCompleted: m._count._all,
      }));

      // Completion trend over the date range (daily buckets)
      const trend: { date: string; count: number }[] = [];
      for (let i = daysNum - 1; i >= 0; i--) {
        const day = new Date();
        day.setDate(day.getDate() - i);
        const dayStart = new Date(day.setHours(0, 0, 0, 0));
        const dayEnd = new Date(day.setHours(23, 59, 59, 999));

        const count = await prisma.task.count({
          where: {
            projectId: { in: projectIds },
            status: 'done',
            completedAt: { gte: dayStart, lte: dayEnd },
          },
        });
        trend.push({ date: dayStart.toISOString().split('T')[0], count });
      }

      const statusMap: Record<string, number> = {};
      tasksByStatus.forEach((s: { status: string; _count: { _all: number } }) => { statusMap[s.status] = s._count._all; });

      const priorityMap: Record<string, number> = {};
      tasksByPriority.forEach((p: { priority: string; _count: { _all: number } }) => { priorityMap[p.priority] = p._count._all; });

      res.json({
        success: true,
        data: {
          overview: {
            totalProjects,
            activeProjects,
            completedTasksInRange: completedInRange,
            totalMembers: team.projects.length,
          },
          tasksByStatus: statusMap,
          tasksByPriority: priorityMap,
          memberProductivity: productivity.sort((a: { tasksCompleted: number }, b: { tasksCompleted: number }) => b.tasksCompleted - a.tasksCompleted),
          completionTrend: trend,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  // GET /api/projects/:projectId/analytics
  async getProjectAnalytics(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { projectId } = req.params;
      const { days = '30' } = req.query;
      const daysNum = parseInt(days as string, 10);
      const since = new Date();
      since.setDate(since.getDate() - daysNum);

      const project = await prisma.project.findUnique({
        where: { id: projectId },
        include: { _count: { select: { tasks: true } } },
      });
      if (!project) throw new NotFoundError('Project not found');

      const [tasksByStatus, tasksByPriority, overdueTasks, completedInRange] = await Promise.all([
        prisma.task.groupBy({
          by: ['status'],
          where: { projectId },
          _count: { _all: true },
        }),
        prisma.task.groupBy({
          by: ['priority'],
          where: { projectId },
          _count: { _all: true },
        }),
        prisma.task.count({
          where: {
            projectId,
            status: { not: 'done' },
            dueDate: { lt: new Date() },
          },
        }),
        prisma.task.count({
          where: { projectId, status: 'done', completedAt: { gte: since } },
        }),
      ]);

      // Completion trend (daily)
      const trend: { date: string; count: number }[] = [];
      for (let i = daysNum - 1; i >= 0; i--) {
        const day = new Date();
        day.setDate(day.getDate() - i);
        const dayStart = new Date(day.setHours(0, 0, 0, 0));
        const dayEnd = new Date(day.setHours(23, 59, 59, 999));

        const count = await prisma.task.count({
          where: {
            projectId,
            status: 'done',
            completedAt: { gte: dayStart, lte: dayEnd },
          },
        });
        trend.push({ date: dayStart.toISOString().split('T')[0], count });
      }

      const statusMap: Record<string, number> = {};
      tasksByStatus.forEach((s: { status: string; _count: { _all: number } }) => { statusMap[s.status] = s._count._all; });

      const priorityMap: Record<string, number> = {};
      tasksByPriority.forEach((p: { priority: string; _count: { _all: number } }) => { priorityMap[p.priority] = p._count._all; });

      const totalTasks = project._count.tasks;
      const doneTasks = statusMap['done'] || 0;
      const completionRate = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

      res.json({
        success: true,
        data: {
          overview: {
            totalTasks,
            completedTasks: doneTasks,
            completionRate,
            overdueTasks,
            completedInRange,
          },
          tasksByStatus: statusMap,
          tasksByPriority: priorityMap,
          completionTrend: trend,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new AnalyticsController();
