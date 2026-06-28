import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { prisma } from '../config/db.js';

export const healthRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.get('/health', async (request, reply) => {
    let dbStatus = 'UP';
    try {
      // Run quick raw query to verify DB connection
      await prisma.$queryRaw`SELECT 1`;
    } catch (error) {
      request.log.error(error, 'Database health check failed');
      dbStatus = 'DOWN';
    }

    const uptime = process.uptime();
    const status = dbStatus === 'UP' ? 'OK' : 'DEGRADED';
    const statusCode = dbStatus === 'UP' ? 200 : 503;

    return reply.status(statusCode).send({
      status,
      database: dbStatus,
      uptime: `${Math.floor(uptime)}s`,
      timestamp: new Date().toISOString(),
    });
  });
};
