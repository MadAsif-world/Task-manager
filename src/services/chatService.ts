import { PrismaClient } from '@prisma/client';
import { emitToChannel } from '../config/socket';

const prisma = new PrismaClient();

class ChatService {
  // Get or create a default channel for a project
  async getOrCreateProjectChannel(projectId: string, userId: string) {
    let channel = await prisma.chatChannel.findFirst({
      where: {
        projectId,
        type: 'project',
      },
      include: {
        members: {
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
        },
      },
    });

    if (!channel) {
      // Get project to use its name
      const project = await prisma.project.findUnique({
        where: { id: projectId },
        select: { name: true, teamId: true },
      });

      if (!project) {
        throw new Error('Project not found');
      }

      // Create channel
      channel = await prisma.chatChannel.create({
        data: {
          projectId,
          name: `${project.name} Chat`,
          type: 'project',
          members: {
            create: {
              userId,
            },
          },
        },
        include: {
          members: {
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
          },
        },
      });
    } else {
      // Make sure user is a member
      const isMember = channel.members.some((m: { userId: string }) => m.userId === userId);
      if (!isMember) {
        await prisma.channelMember.create({
          data: {
            channelId: channel.id,
            userId,
          },
        });
      }
    }

    return channel;
  }

  // Get channels for a project
  async getProjectChannels(projectId: string) {
    return prisma.chatChannel.findMany({
      where: { projectId },
      include: {
        members: {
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
        },
        _count: {
          select: { messages: true },
        },
      },
    });
  }

  // Get messages for a channel with pagination
  async getChannelMessages(
    channelId: string,
    userId: string,
    cursor?: string,
    limit: number = 50
  ) {
    const messages = await prisma.chatMessage.findMany({
      where: { channelId },
      take: limit + 1,
      cursor: cursor ? { id: cursor } : undefined,
      orderBy: { createdAt: 'desc' },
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

    // Update last read
    await prisma.channelMember.updateMany({
      where: {
        channelId,
        userId,
      },
      data: {
        lastReadAt: new Date(),
      },
    });

    const hasMore = messages.length > limit;
    if (hasMore) {
      messages.pop();
    }

    return {
      messages: messages.reverse(),
      hasMore,
      nextCursor: hasMore ? messages[0]?.id : null,
    };
  }

  // Send a message
  async sendMessage(channelId: string, userId: string, content: string) {
    const message = await prisma.chatMessage.create({
      data: {
        channelId,
        userId,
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

    // Emit to all channel members
    emitToChannel(channelId, 'message:new', message);

    return message;
  }

  // Edit a message
  async editMessage(messageId: string, userId: string, content: string) {
    const message = await prisma.chatMessage.findUnique({
      where: { id: messageId },
    });

    if (!message) {
      throw new Error('Message not found');
    }

    if (message.userId !== userId) {
      throw new Error('Not authorized to edit this message');
    }

    const updatedMessage = await prisma.chatMessage.update({
      where: { id: messageId },
      data: {
        content,
        isEdited: true,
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

    // Emit update to channel
    emitToChannel(message.channelId, 'message:updated', updatedMessage);

    return updatedMessage;
  }

  // Delete a message
  async deleteMessage(messageId: string, userId: string) {
    const message = await prisma.chatMessage.findUnique({
      where: { id: messageId },
    });

    if (!message) {
      throw new Error('Message not found');
    }

    if (message.userId !== userId) {
      throw new Error('Not authorized to delete this message');
    }

    await prisma.chatMessage.delete({
      where: { id: messageId },
    });

    // Emit delete to channel
    emitToChannel(message.channelId, 'message:deleted', { id: messageId });

    return { id: messageId };
  }

  // Mark channel as read
  async markAsRead(channelId: string, userId: string) {
    await prisma.channelMember.updateMany({
      where: {
        channelId,
        userId,
      },
      data: {
        lastReadAt: new Date(),
      },
    });

    return { success: true };
  }

  // Get unread count for a user across all channels
  async getUnreadCounts(userId: string) {
    const memberships = await prisma.channelMember.findMany({
      where: { userId },
      include: {
        channel: {
          include: {
            _count: {
              select: { messages: true },
            },
          },
        },
      },
    });

    const counts: Record<string, number> = {};

    for (const membership of memberships) {
      const unreadCount = await prisma.chatMessage.count({
        where: {
          channelId: membership.channelId,
          createdAt: {
            gt: membership.lastReadAt || new Date(0),
          },
        },
      });

      counts[membership.channelId] = unreadCount;
    }

    return counts;
  }
}

export default new ChatService();
