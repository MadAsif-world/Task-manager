import prisma from '../config/database';

interface CreateNotificationParams {
  userId: string;
  type: string;
  title: string;
  message: string;
  metadata?: Record<string, any>;
  actionUrl?: string;
}

export class NotificationService {
  async createNotification(params: CreateNotificationParams) {
    return prisma.notification.create({
      data: {
        userId: params.userId,
        type: params.type,
        title: params.title,
        message: params.message,
        metadata: params.metadata,
        actionUrl: params.actionUrl,
      },
    });
  }

  async getUserNotifications(userId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [notifications, total] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.notification.count({ where: { userId } }),
    ]);

    return {
      notifications,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  async getUnreadCount(userId: string): Promise<number> {
    return prisma.notification.count({ where: { userId, isRead: false } });
  }

  async markAsRead(notificationId: string, userId: string) {
    return prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { isRead: true },
    });
  }

  async markAllAsRead(userId: string) {
    return prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }

  async deleteNotification(notificationId: string, userId: string) {
    return prisma.notification.deleteMany({
      where: { id: notificationId, userId },
    });
  }

  async getUserPreferences(userId: string) {
    let prefs = await prisma.notificationPreference.findUnique({ where: { userId } });
    if (!prefs) {
      prefs = await prisma.notificationPreference.create({ data: { userId } });
    }
    return prefs;
  }

  async updatePreferences(userId: string, data: Partial<{
    emailEnabled: boolean;
    taskAssigned: boolean;
    commentsEnabled: boolean;
    dueDateReminder: boolean;
    chatMessages: boolean;
  }>) {
    return prisma.notificationPreference.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
  }

  // Helper: notify when a task is assigned
  async notifyTaskAssigned(assigneeId: string, assignerName: string, taskTitle: string, taskId: string, projectId: string) {
    return this.createNotification({
      userId: assigneeId,
      type: 'task_assigned',
      title: 'Task Assigned',
      message: `${assignerName} assigned you "${taskTitle}"`,
      metadata: { taskId, projectId },
      actionUrl: `/projects/${projectId}`,
    });
  }

  // Helper: notify when a comment is added
  async notifyCommentAdded(taskOwnerId: string, commenterName: string, taskTitle: string, taskId: string, projectId: string) {
    return this.createNotification({
      userId: taskOwnerId,
      type: 'comment_added',
      title: 'New Comment',
      message: `${commenterName} commented on "${taskTitle}"`,
      metadata: { taskId, projectId },
      actionUrl: `/projects/${projectId}`,
    });
  }
}

export default new NotificationService();
