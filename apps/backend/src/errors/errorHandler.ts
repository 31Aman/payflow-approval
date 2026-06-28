import { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';

export function errorHandler(
  error: FastifyError,
  request: FastifyRequest,
  reply: FastifyReply
) {
  // Log request info & error
  request.log.error({
    url: request.url,
    method: request.method,
    ip: request.ip,
    error: {
      message: error.message,
      stack: error.stack,
      code: error.code,
    },
  }, 'Request failed');

  // Handle Zod Validation errors
  if (error instanceof ZodError) {
    return reply.status(400).send({
      error: 'Bad Request',
      message: 'Validation failed',
      details: error.errors.map((err) => ({
        path: err.path.join('.'),
        message: err.message,
      })),
    });
  }

  // Handle Fastify Validation errors (if any schema validation is used)
  if (error.validation) {
    return reply.status(400).send({
      error: 'Bad Request',
      message: 'Validation failed',
      details: error.validation,
    });
  }

  // Custom Business Errors mapping
  const message = error.message;

  switch (message) {
    case 'INVALID_CREDENTIALS':
      return reply.status(401).send({
        error: 'Unauthorized',
        message: 'Invalid email or password',
      });

    case 'UNAUTHORIZED_ROLE':
      return reply.status(403).send({
        error: 'Forbidden',
        message: 'You do not have the required role to perform this action',
      });

    case 'FORBIDDEN_CLAIM_ACCESS':
    case 'FORBIDDEN':
      return reply.status(403).send({
        error: 'Forbidden',
        message: 'Access to this resource is denied',
      });

    case 'NOT_FOUND':
      return reply.status(404).send({
        error: 'Not Found',
        message: 'The requested resource was not found',
      });

    case 'INVALID_STATE':
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid claim state transition requested',
      });

    case 'CONCURRENCY_ERROR':
      return reply.status(409).send({
        error: 'Conflict',
        message: 'The claim was modified by another request. Please refresh and try again.',
      });

    case 'INVALID_AMOUNT':
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Claim amount must be greater than zero',
      });

    case 'AMOUNT_TOO_HIGH':
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Claim amount cannot exceed ₹1,000,000',
      });

    case 'INVALID_CATEGORY':
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid expense category provided',
      });

    default:
      // Internal server errors
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: process.env.NODE_ENV === 'production'
          ? 'An unexpected error occurred'
          : message,
      });
  }
}
