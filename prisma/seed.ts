import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting database seeding...');

  // Create demo users
  const hashedPassword = await bcrypt.hash('password123', 10);

  const user1 = await prisma.user.upsert({
    where: { email: 'john@example.com' },
    update: {},
    create: {
      email: 'john@example.com',
      password: hashedPassword,
      firstName: 'John',
      lastName: 'Doe',
    },
  });

  const user2 = await prisma.user.upsert({
    where: { email: 'jane@example.com' },
    update: {},
    create: {
      email: 'jane@example.com',
      password: hashedPassword,
      firstName: 'Jane',
      lastName: 'Smith',
    },
  });

  const user3 = await prisma.user.upsert({
    where: { email: 'bob@example.com' },
    update: {},
    create: {
      email: 'bob@example.com',
      password: hashedPassword,
      firstName: 'Bob',
      lastName: 'Johnson',
    },
  });

  console.log('Created demo users');

  // Create a demo team
  const team = await prisma.team.create({
    data: {
      name: 'Demo Team',
      description: 'A sample team for testing',
      subscriptionTier: 'free',
      storageLimit: 1073741824, // 1GB
    },
  });

  console.log('Created demo team');

  // Add members to team
  await prisma.teamMember.createMany({
    data: [
      { userId: user1.id, teamId: team.id, role: 'owner' },
      { userId: user2.id, teamId: team.id, role: 'admin' },
      { userId: user3.id, teamId: team.id, role: 'member' },
    ],
  });

  console.log('Added team members');

  // Create demo projects
  const project1 = await prisma.project.create({
    data: {
      teamId: team.id,
      name: 'Website Redesign',
      description: 'Redesign company website with modern UI/UX',
      status: 'active',
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-03-31'),
    },
  });

  const project2 = await prisma.project.create({
    data: {
      teamId: team.id,
      name: 'Mobile App Development',
      description: 'Build iOS and Android mobile applications',
      status: 'active',
      startDate: new Date('2024-02-01'),
    },
  });

  console.log('Created demo projects');

  // Create demo tasks
  const task1 = await prisma.task.create({
    data: {
      projectId: project1.id,
      title: 'Design homepage mockup',
      description: 'Create high-fidelity mockup for the new homepage',
      status: 'in_progress',
      priority: 'high',
      assigneeId: user2.id,
      createdById: user1.id,
      dueDate: new Date('2024-01-15'),
    },
  });

  const task2 = await prisma.task.create({
    data: {
      projectId: project1.id,
      title: 'Implement responsive navigation',
      description: 'Build mobile-friendly navigation component',
      status: 'todo',
      priority: 'medium',
      assigneeId: user3.id,
      createdById: user1.id,
      dueDate: new Date('2024-01-20'),
    },
  });

  const task3 = await prisma.task.create({
    data: {
      projectId: project2.id,
      title: 'Set up React Native project',
      description: 'Initialize React Native project with required dependencies',
      status: 'done',
      priority: 'high',
      assigneeId: user1.id,
      createdById: user2.id,
      completedAt: new Date(),
    },
  });

  const task4 = await prisma.task.create({
    data: {
      projectId: project2.id,
      title: 'Design app icon and splash screen',
      description: 'Create branding assets for mobile app',
      status: 'review',
      priority: 'medium',
      assigneeId: user2.id,
      createdById: user1.id,
    },
  });

  console.log('Created demo tasks');

  // Create demo comments
  await prisma.comment.createMany({
    data: [
      {
        taskId: task1.id,
        userId: user1.id,
        content: 'Looking great! Can you add a hero section?',
      },
      {
        taskId: task1.id,
        userId: user2.id,
        content: 'Sure, I\'ll include that in the next iteration.',
      },
      {
        taskId: task4.id,
        userId: user1.id,
        content: 'Please use our brand colors from the style guide.',
      },
    ],
  });

  console.log('Created demo comments');

  // Create demo activities
  await prisma.activity.createMany({
    data: [
      {
        userId: user1.id,
        taskId: task1.id,
        action: 'created',
        entityType: 'task',
      },
      {
        userId: user2.id,
        taskId: task1.id,
        action: 'updated',
        entityType: 'task',
        metadata: { field: 'status', from: 'todo', to: 'in_progress' },
      },
      {
        userId: user1.id,
        taskId: task3.id,
        action: 'completed',
        entityType: 'task',
      },
    ],
  });

  console.log('Created demo activities');

  console.log('Database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
