import { FastifyRequest, FastifyReply, preHandlerHookHandler } from 'fastify';
import { Role } from '@prisma/client';
import { AuthService } from '../services/AuthService.js';

const authService = new AuthService();

export const requireAuth: preHandlerHookHandler = async (
  request: FastifyRequest,
  reply: FastifyReply
) => {
  const sessionId = request.cookies.sessionId;

  if (!sessionId) {
    return reply.status(401).send({ error: 'Unauthorized', message: 'No session cookie provided' });
  }

  // If cookie is signed, unsign it
  const unsignedCookie = request.unsignCookie(sessionId);
  const token = unsignedCookie.valid ? unsignedCookie.value : sessionId;

  if (!token) {
    return reply.status(401).send({ error: 'Unauthorized', message: 'Invalid session token format' });
  }

  try {
    const user = await authService.validateSession(token);
    if (!user) {
      return reply.status(401).send({ error: 'Unauthorized', message: 'Session expired or invalid' });
    }

    request.user = user;
    request.organizationId = user.organizationId;
  } catch (error) {
    request.log.error(error, 'Authentication error');
    return reply.status(500).send({ error: 'Internal Server Error', message: 'Authentication processing failed' });
  }
};

export const requireRole = (allowedRoles: Role[]): preHandlerHookHandler => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    // requireAuth must be run before this middleware
    if (!request.user) {
      return reply.status(401).send({ error: 'Unauthorized', message: 'Authentication required' });
    }

    if (!allowedRoles.includes(request.user.role)) {
      return reply.status(403).send({
        error: 'Forbidden',
        message: `Role ${request.user.role} does not have permission to access this resource`,
      });
    }
  };
};
