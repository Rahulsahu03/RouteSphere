import 'dotenv/config';
import { Worker, Queue } from 'bullmq';
import IORedis from 'ioredis';
import { PrismaClient } from '@prisma/client';
import pino from 'pino';

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
const prisma = new PrismaClient();
const connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

export const notificationQueue = new Queue('notifications', { connection });

const notificationWorker = new Worker(
  'notifications',
  async (job) => {
    const { notificationId, channel, title } = job.data;
    logger.info({ jobId: job.id, notificationId, channel }, `Processing notification: ${title}`);

    await prisma.notificationAttempt.create({
      data: {
        notificationId,
        attemptNumber: job.attemptsMade + 1,
        status: 'SENT',
      },
    });

    await prisma.notification.update({
      where: { id: notificationId },
      data: { status: 'SENT' },
    });
  },
  { connection, concurrency: 5 }
);

notificationWorker.on('failed', async (job, err) => {
  logger.error({ jobId: job?.id, err: err.message }, 'Notification job failed');
});

logger.info('RouteSphere BullMQ Worker started');

process.on('SIGTERM', async () => {
  await notificationWorker.close();
  await prisma.$disconnect();
  process.exit(0);
});
