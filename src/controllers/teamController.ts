import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import prisma from '../config/database';
import { NotFoundError, ForbiddenError, ConflictError } from '../utils/errors';
import storageService from '../services/storageService';

export class TeamController {
  // Get all teams for the authenticated user
  async getUserTeams(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.userId!;

      const teams = await prisma.team.findMany({
        where: {
          members: {
            some: { userId },
          },
        },
        include: {
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  email: true,
                  firstName: true,
                  lastName: true,
                  avatar: true,
                },
              },
            },
          },
          _count: {
            select: {
              projects: true,
            },
          },
        },
      });

      res.json({
        success: true,
        data: teams,
      });
    } catch (error) {
      next(error);
    }
  }

  // Create a new team
  async createTeam(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.userId!;
      const { name, description } = req.body;

      const team = await prisma.team.create({
        data: {
          name,
          description,
          members: {
            create: {
              userId,
              role: 'owner',
            },
          },
        },
        include: {
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  email: true,
                  firstName: true,
                  lastName: true,
                },
              },
            },
          },
        },
      });

      res.status(201).json({
        success: true,
        data: team,
      });
    } catch (error) {
      next(error);
    }
  }

  // Get team details
  async getTeam(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { teamId } = req.params;

      const team = await prisma.team.findUnique({
        where: { id: teamId },
        include: {
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  email: true,
                  firstName: true,
                  lastName: true,
                  avatar: true,
                },
              },
            },
          },
          projects: {
            include: {
              _count: {
                select: { tasks: true },
              },
            },
          },
        },
      });

      if (!team) {
        throw new NotFoundError('Team not found');
      }

      res.json({
        success: true,
        data: team,
      });
    } catch (error) {
      next(error);
    }
  }

  // Update team
  async updateTeam(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { teamId } = req.params;
      const { name, description, subscriptionTier } = req.body;

      const updateData: any = {};
      if (name) updateData.name = name;
      if (description !== undefined) updateData.description = description;
      if (subscriptionTier) {
        updateData.subscriptionTier = subscriptionTier;
        updateData.storageLimit = storageService.getStorageLimitByTier(subscriptionTier);
      }

      const team = await prisma.team.update({
        where: { id: teamId },
        data: updateData,
      });

      res.json({
        success: true,
        data: team,
      });
    } catch (error) {
      next(error);
    }
  }

  // Delete team
  async deleteTeam(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { teamId } = req.params;

      await prisma.team.delete({
        where: { id: teamId },
      });

      res.json({
        success: true,
        message: 'Team deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  // Add team member
  async addTeamMember(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { teamId } = req.params;
      const { email, role = 'member' } = req.body;

      // Find user by email
      const user = await prisma.user.findUnique({
        where: { email },
      });

      if (!user) {
        throw new NotFoundError('User not found with this email');
      }

      // Check if already a member
      const existingMember = await prisma.teamMember.findUnique({
        where: {
          userId_teamId: {
            userId: user.id,
            teamId,
          },
        },
      });

      if (existingMember) {
        throw new ConflictError('User is already a team member');
      }

      // Add member
      const member = await prisma.teamMember.create({
        data: {
          userId: user.id,
          teamId,
          role,
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
              avatar: true,
            },
          },
        },
      });

      res.status(201).json({
        success: true,
        data: member,
      });
    } catch (error) {
      next(error);
    }
  }

  // Remove team member
  async removeTeamMember(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { teamId, userId } = req.params;

      // Cannot remove team owner
      const member = await prisma.teamMember.findUnique({
        where: {
          userId_teamId: {
            userId,
            teamId,
          },
        },
      });

      if (member?.role === 'owner') {
        throw new ForbiddenError('Cannot remove team owner');
      }

      await prisma.teamMember.delete({
        where: {
          userId_teamId: {
            userId,
            teamId,
          },
        },
      });

      res.json({
        success: true,
        message: 'Team member removed successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  // Update team member role
  async updateMemberRole(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { teamId, userId } = req.params;
      const { role } = req.body;

      const member = await prisma.teamMember.update({
        where: {
          userId_teamId: {
            userId,
            teamId,
          },
        },
        data: { role },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      });

      res.json({
        success: true,
        data: member,
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new TeamController();
