import fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import dotenv from 'dotenv';
import { authRoutes } from './routes/authRoutes.js';
import { claimRoutes } from './routes/claimRoutes.js';
import { healthRoutes } from './routes/healthRoutes.js';
import { errorHandler } from './errors/errorHandler.js';

// Load env variables
dotenv.config();

export function buildApp(): FastifyInstance {
  const app = fastify({
    logger: {
      level: process.env.NODE_ENV === 'test' ? 'silent' : 'info',
      serializers: {
        req(request) {
          return {
            method: request.method,
            url: request.url,
            hostname: request.hostname,
            remoteAddress: request.ip,
          };
        },
      },
    },
  });

  // 1. Security Headers
  app.register(helmet, {
    global: true,
  });

  // 2. CORS configurations
  app.register(cors, {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Cookie'],
  });

  // 3. Cookie parser with signed cookie support
  app.register(cookie, {
    secret: process.env.COOKIE_SECRET || 'fallback-cookie-secret-longer-than-32-characters',
    hook: 'onRequest',
  });

  // 4. Rate Limiting
  app.register(rateLimit, {
    max: 100, // 100 requests
    timeWindow: '1 minute', // per minute
  });

  // 5. Error Handler
  app.setErrorHandler(errorHandler);

  // 6. Register routes
  app.register(healthRoutes);
  app.register(authRoutes, { prefix: '/auth' });
  app.register(claimRoutes, { prefix: '/claims' });

  return app;
}
