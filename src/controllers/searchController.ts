import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import prisma from '../config/database';

export class SearchController {
  // GET /api/search?q=query&type=all|tasks|projects|users
  async globalSearch(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.userId!;
      const q = ((req.query.q as string) || '').trim();
      const type = (req.query.type as string) || 'all';

      if (!q || q.length < 2) {
        res.json({ success: true, data: { tasks: [], projects: [], users: [] } });
        return;
      }

      // Get teams the user belongs to (for scoping results)
      const userTeams = await prisma.teamMember.findMany({
        where: { userId },
        select: { teamId: true },
      });
      const teamIds = userTeams.map((t: { teamId: string }) => t.teamId);

      // Get projects accessible to user
      const accessibleProjects = await prisma.project.findMany({
        where: { teamId: { in: teamIds } },
        select: { id: true },
      });
      const projectIds = accessibleProjects.map((p: { id: string }) => p.id);

      const results: { tasks: any[]; projects: any[]; users: any[] } = {
        tasks: [],
        projects: [],
        users: [],
      };

      // Search tasks
      if (type === 'all' || type === 'tasks') {
        results.tasks = await prisma.task.findMany({
          where: {
            projectId: { in: projectIds },
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { description: { contains: q, mode: 'insensitive' } },
            ],
          },
          include: {
            project: { select: { id: true, name: true } },
            assignee: { select: { id: true, firstName: true, lastName: true } },
          },
          take: 8,
          orderBy: { updatedAt: 'desc' },
        });
      }

      // Search projects
      if (type === 'all' || type === 'projects') {
        results.projects = await prisma.project.findMany({
          where: {
            teamId: { in: teamIds },
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { description: { contains: q, mode: 'insensitive' } },
            ],
          },
          include: {
            team: { select: { id: true, name: true } },
            _count: { select: { tasks: true } },
          },
          take: 6,
          orderBy: { updatedAt: 'desc' },
        });
      }

      // Search users (within same teams)
      if (type === 'all' || type === 'users') {
        const teamMemberUserIds = await prisma.teamMember.findMany({
          where: { teamId: { in: teamIds } },
          select: { userId: true },
          distinct: ['userId'],
        });
        const colleagueIds = teamMemberUserIds.map((m: { userId: string }) => m.userId);

        results.users = await prisma.user.findMany({
          where: {
            id: { in: colleagueIds },
            OR: [
              { firstName: { contains: q, mode: 'insensitive' } },
              { lastName: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
            ],
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            avatar: true,
          },
          take: 5,
        });
      }

      res.json({ success: true, data: results });
    } catch (error) {
      next(error);
    }
  }
}

export default new SearchController();
