import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { AuthService } from '../services/AuthService.js';
import { loginSchema } from '../validators/schemas.js';
import { requireAuth } from '../middleware/auth.js';

const authService = new AuthService();

export const authRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  // POST /auth/login
  fastify.post('/login', async (request, reply) => {
    // Validate request body
    const body = loginSchema.parse(request.body);

    const { sessionToken, expiresAt, user } = await authService.login(body.email, body.password);

    // Set cookie
    reply.setCookie('sessionId', sessionToken, {
      path: '/',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      expires: expiresAt,
      signed: true,
    });

    return reply.status(200).send({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        organizationId: user.organizationId,
        createdAt: user.createdAt.toISOString(),
      },
    });
  });

  // POST /auth/logout
  fastify.post('/logout', { preHandler: [requireAuth] }, async (request, reply) => {
    const sessionId = request.cookies.sessionId;
    if (sessionId) {
      const unsigned = request.unsignCookie(sessionId);
      const token = unsigned.valid ? unsigned.value : sessionId;
      if (token) {
        await authService.logout(token);
      }
    }

    // Clear cookie
    reply.clearCookie('sessionId', {
      path: '/',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
    });

    return reply.status(200).send({ message: 'Logged out successfully' });
  });

  // GET /auth/me
  fastify.get('/me', { preHandler: [requireAuth] }, async (request, reply) => {
    const user = request.user!;
    return reply.status(200).send({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        organizationId: user.organizationId,
        createdAt: user.createdAt.toISOString(),
      },
    });
  });
};
