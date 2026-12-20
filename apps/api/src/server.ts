import 'dotenv/config';
import { app } from './app';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';

const PORT = Number(process.env.PORT || 4000);

const server = app.listen(PORT, () => {
  logger.info(`RouteSphere API listening on port ${PORT}`);
  logger.info(`Swagger UI available at http://localhost:${PORT}/api/docs`);
});

async function shutdown(signal: string) {
  logger.info({ signal }, 'Graceful shutdown initiated');
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
