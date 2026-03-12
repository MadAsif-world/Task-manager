import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import prisma from '../config/database';
import { NotFoundError } from '../utils/errors';

export class ProjectController {
  // Get all projects in a team
  async getTeamProjects(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { teamId } = req.params;
      const { status } = req.query;

      const where: any = { teamId };
      if (status) {
        where.status = status;
      }

      const projects = await prisma.project.findMany({
        where,
        include: {
          _count: {
            select: {
              tasks: true,
            },
          },
          tasks: {
            where: {
              status: 'done',
            },
            select: {
              id: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      // Calculate completion percentage for each project
      const projectsWithStats = projects.map((project: { _count: { tasks: number }; tasks: unknown[] } & Record<string, unknown>) => ({
        ...project,
        totalTasks: project._count.tasks,
        completedTasks: project.tasks.length,
        completionPercentage:
          project._count.tasks > 0
            ? Math.round((project.tasks.length / project._count.tasks) * 100)
            : 0,
      }));

      res.json({
        success: true,
        data: projectsWithStats,
      });
    } catch (error) {
      next(error);
    }
  }

  // Create a new project
  async createProject(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { teamId } = req.params;
      const { name, description, startDate, endDate } = req.body;

      const project = await prisma.project.create({
        data: {
          teamId,
          name,
          description,
          startDate: startDate ? new Date(startDate) : null,
          endDate: endDate ? new Date(endDate) : null,
        },
      });

      // Log activity
      await prisma.activity.create({
        data: {
          userId: req.userId!,
          action: 'created',
          entityType: 'project',
          metadata: { projectId: project.id, projectName: project.name },
        },
      });

      res.status(201).json({
        success: true,
        data: project,
      });
    } catch (error) {
      next(error);
    }
  }

  // Get project details
  async getProject(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;

      const project = await prisma.project.findUnique({
        where: { id },
        include: {
          team: {
            select: {
              id: true,
              name: true,
            },
          },
          tasks: {
            include: {
              assignee: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  avatar: true,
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
          },
        },
      });

      if (!project) {
        throw new NotFoundError('Project not found');
      }

      res.json({
        success: true,
        data: project,
      });
    } catch (error) {
      next(error);
    }
  }

  // Update project
  async updateProject(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { name, description, status, startDate, endDate } = req.body;

      const updateData: any = {};
      if (name) updateData.name = name;
      if (description !== undefined) updateData.description = description;
      if (status) updateData.status = status;
      if (startDate !== undefined)
        updateData.startDate = startDate ? new Date(startDate) : null;
      if (endDate !== undefined)
        updateData.endDate = endDate ? new Date(endDate) : null;

      const project = await prisma.project.update({
        where: { id },
        data: updateData,
      });

      // Log activity
      await prisma.activity.create({
        data: {
          userId: req.userId!,
          action: 'updated',
          entityType: 'project',
          metadata: { projectId: project.id, changes: updateData },
        },
      });

      res.json({
        success: true,
        data: project,
      });
    } catch (error) {
      next(error);
    }
  }

  // Delete project
  async deleteProject(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;

      const project = await prisma.project.findUnique({
        where: { id },
        select: { name: true },
      });

      await prisma.project.delete({
        where: { id },
      });

      // Log activity
      await prisma.activity.create({
        data: {
          userId: req.userId!,
          action: 'deleted',
          entityType: 'project',
          metadata: { projectId: id, projectName: project?.name },
        },
      });

      res.json({
        success: true,
        message: 'Project deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new ProjectController();
