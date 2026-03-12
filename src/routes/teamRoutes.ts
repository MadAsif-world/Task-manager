import { Router } from 'express';
import { body, param } from 'express-validator';
import teamController from '../controllers/teamController';
import projectController from '../controllers/projectController';
import { authenticate, checkTeamMembership, checkTeamAdmin } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get all teams for user
router.get('/', teamController.getUserTeams);

// Create new team
router.post(
  '/',
  validate([
    body('name').notEmpty().withMessage('Team name is required'),
    body('description').optional(),
  ]),
  teamController.createTeam
);

// Get team details
router.get(
  '/:teamId',
  validate([param('teamId').isUUID().withMessage('Valid team ID is required')]),
  checkTeamMembership,
  teamController.getTeam
);

// Update team
router.put(
  '/:teamId',
  validate([
    param('teamId').isUUID().withMessage('Valid team ID is required'),
    body('name').optional().notEmpty().withMessage('Team name cannot be empty'),
    body('description').optional(),
    body('subscriptionTier')
      .optional()
      .isIn(['free', 'starter', 'pro', 'enterprise'])
      .withMessage('Invalid subscription tier'),
  ]),
  checkTeamAdmin,
  teamController.updateTeam
);

// Delete team
router.delete(
  '/:teamId',
  validate([param('teamId').isUUID().withMessage('Valid team ID is required')]),
  checkTeamAdmin,
  teamController.deleteTeam
);

// Add team member
router.post(
  '/:teamId/members',
  validate([
    param('teamId').isUUID().withMessage('Valid team ID is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('role')
      .optional()
      .isIn(['member', 'admin'])
      .withMessage('Invalid role'),
  ]),
  checkTeamAdmin,
  teamController.addTeamMember
);

// Remove team member
router.delete(
  '/:teamId/members/:userId',
  validate([
    param('teamId').isUUID().withMessage('Valid team ID is required'),
    param('userId').isUUID().withMessage('Valid user ID is required'),
  ]),
  checkTeamAdmin,
  teamController.removeTeamMember
);

// Update member role
router.put(
  '/:teamId/members/:userId',
  validate([
    param('teamId').isUUID().withMessage('Valid team ID is required'),
    param('userId').isUUID().withMessage('Valid user ID is required'),
    body('role')
      .isIn(['member', 'admin', 'owner'])
      .withMessage('Invalid role'),
  ]),
  checkTeamAdmin,
  teamController.updateMemberRole
);

// ==================== PROJECT ROUTES ====================

// Get all projects in a team
router.get(
  '/:teamId/projects',
  validate([param('teamId').isUUID().withMessage('Valid team ID is required')]),
  checkTeamMembership,
  projectController.getTeamProjects
);

// Create new project in a team
router.post(
  '/:teamId/projects',
  validate([
    param('teamId').isUUID().withMessage('Valid team ID is required'),
    body('name').notEmpty().withMessage('Project name is required'),
    body('description').optional(),
    body('startDate').optional().isISO8601().withMessage('Valid start date is required'),
    body('endDate').optional().isISO8601().withMessage('Valid end date is required'),
  ]),
  checkTeamMembership,
  projectController.createProject
);

export default router;
