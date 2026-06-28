import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ExpenseClaimService } from '../services/ExpenseClaimService.js';
import { AuditTrailRepository } from '../repositories/AuditTrailRepository.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Role, ClaimStatus } from '@prisma/client';
import {
  createClaimSchema,
  editClaimSchema,
  transitionClaimSchema,
  listClaimsQuerySchema,
  claimIdParamsSchema,
} from '../validators/schemas.js';

const claimService = new ExpenseClaimService();
const auditRepo = new AuditTrailRepository();

export const claimRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  // Apply requireAuth to all claims routes
  fastify.addHook('preHandler', requireAuth);

  // GET /claims - List claims (role-scoped, filters, pagination)
  fastify.get('/', async (request, reply) => {
    const query = listClaimsQuerySchema.parse(request.query);
    const { id: userId, role: userRole, organizationId } = request.user!;

    const result = await claimService.listClaims({
      organizationId,
      userId,
      userRole,
      status: query.status,
      page: query.page,
      limit: query.limit,
    });

    const claimsJson = result.claims.map((claim) => ({
      id: claim.id,
      amount: Number(claim.amount),
      category: claim.category,
      description: claim.description,
      status: claim.status,
      version: claim.version,
      createdById: claim.createdById,
      createdBy: claim.createdBy,
      organizationId: claim.organizationId,
      createdAt: claim.createdAt.toISOString(),
      updatedAt: claim.updatedAt.toISOString(),
    }));

    return reply.status(200).send({
      claims: claimsJson,
      total: result.total,
      page: query.page,
      limit: query.limit,
    });
  });

  // GET /claims/:id - Get single claim details
  fastify.get('/:id', async (request, reply) => {
    const { id } = claimIdParamsSchema.parse(request.params);
    const { id: userId, role: userRole, organizationId } = request.user!;

    const claim = await claimService.getClaimById(id, organizationId, userId, userRole);

    return reply.status(200).send({
      id: claim.id,
      amount: Number(claim.amount),
      category: claim.category,
      description: claim.description,
      status: claim.status,
      version: claim.version,
      createdById: claim.createdById,
      createdBy: claim.createdBy,
      organizationId: claim.organizationId,
      createdAt: claim.createdAt.toISOString(),
      updatedAt: claim.updatedAt.toISOString(),
    });
  });

  // GET /claims/:id/audit - View full status history/audit trail
  fastify.get('/:id/audit', async (request, reply) => {
    const { id } = claimIdParamsSchema.parse(request.params);
    const { id: userId, role: userRole, organizationId } = request.user!;

    // 1. Verify access to claim
    await claimService.getClaimById(id, organizationId, userId, userRole);

    // 2. Fetch audits
    const audits = await auditRepo.findByClaimId(id, organizationId);

    const auditsJson = audits.map((audit) => ({
      id: audit.id,
      expenseClaimId: audit.expenseClaimId,
      oldStatus: audit.oldStatus,
      newStatus: audit.newStatus,
      userId: audit.userId,
      user: audit.user,
      note: audit.note,
      createdAt: audit.createdAt.toISOString(),
    }));

    return reply.status(200).send({ audits: auditsJson });
  });

  // POST /claims - Create claim (Employees only)
  fastify.post('/', { preHandler: [requireRole([Role.EMPLOYEE])] }, async (request, reply) => {
    const body = createClaimSchema.parse(request.body);
    const { id: userId, role: userRole, organizationId } = request.user!;

    const claim = await claimService.createClaim({
      amount: body.amount,
      category: body.category,
      description: body.description,
      createdById: userId,
      organizationId,
      userRole,
    });

    return reply.status(201).send({
      id: claim.id,
      amount: Number(claim.amount),
      category: claim.category,
      description: claim.description,
      status: claim.status,
      version: claim.version,
      createdById: claim.createdById,
      createdBy: claim.createdBy,
      organizationId: claim.organizationId,
      createdAt: claim.createdAt.toISOString(),
      updatedAt: claim.updatedAt.toISOString(),
    });
  });

  // PUT /claims/:id - Edit draft claim (Employees only)
  fastify.put('/:id', { preHandler: [requireRole([Role.EMPLOYEE])] }, async (request, reply) => {
    const { id } = claimIdParamsSchema.parse(request.params);
    const body = editClaimSchema.parse(request.body);
    const { id: userId, role: userRole, organizationId } = request.user!;

    const claim = await claimService.editDraftClaim({
      id,
      organizationId,
      userId,
      userRole,
      amount: body.amount,
      category: body.category,
      description: body.description,
      version: body.version,
    });

    return reply.status(200).send({
      id: claim.id,
      amount: Number(claim.amount),
      category: claim.category,
      description: claim.description,
      status: claim.status,
      version: claim.version,
      createdById: claim.createdById,
      createdBy: claim.createdBy,
      organizationId: claim.organizationId,
      createdAt: claim.createdAt.toISOString(),
      updatedAt: claim.updatedAt.toISOString(),
    });
  });

  // POST /claims/:id/submit - Submit claim (Employees only)
  fastify.post('/:id/submit', { preHandler: [requireRole([Role.EMPLOYEE])] }, async (request, reply) => {
    const { id } = claimIdParamsSchema.parse(request.params);
    const body = transitionClaimSchema.parse(request.body);
    const { id: userId, role: userRole, organizationId } = request.user!;

    const claim = await claimService.submitClaim({
      id,
      organizationId,
      userId,
      userRole,
      version: body.version,
      note: body.note,
    });

    return reply.status(200).send({
      id: claim.id,
      amount: Number(claim.amount),
      category: claim.category,
      description: claim.description,
      status: claim.status,
      version: claim.version,
      createdById: claim.createdById,
      createdBy: claim.createdBy,
      organizationId: claim.organizationId,
      createdAt: claim.createdAt.toISOString(),
      updatedAt: claim.updatedAt.toISOString(),
    });
  });

  // POST /claims/:id/approve - Approve claim (Managers only)
  fastify.post('/:id/approve', { preHandler: [requireRole([Role.MANAGER])] }, async (request, reply) => {
    const { id } = claimIdParamsSchema.parse(request.params);
    const body = transitionClaimSchema.parse(request.body);
    const { id: userId, role: userRole, organizationId } = request.user!;

    const claim = await claimService.approveClaim({
      id,
      organizationId,
      userId,
      userRole,
      version: body.version,
      note: body.note,
    });

    return reply.status(200).send({
      id: claim.id,
      amount: Number(claim.amount),
      category: claim.category,
      description: claim.description,
      status: claim.status,
      version: claim.version,
      createdById: claim.createdById,
      createdBy: claim.createdBy,
      organizationId: claim.organizationId,
      createdAt: claim.createdAt.toISOString(),
      updatedAt: claim.updatedAt.toISOString(),
    });
  });

  // POST /claims/:id/reject - Reject claim (Managers only)
  fastify.post('/:id/reject', { preHandler: [requireRole([Role.MANAGER])] }, async (request, reply) => {
    const { id } = claimIdParamsSchema.parse(request.params);
    const body = transitionClaimSchema.parse(request.body);
    const { id: userId, role: userRole, organizationId } = request.user!;

    const claim = await claimService.rejectClaim({
      id,
      organizationId,
      userId,
      userRole,
      version: body.version,
      note: body.note,
    });

    return reply.status(200).send({
      id: claim.id,
      amount: Number(claim.amount),
      category: claim.category,
      description: claim.description,
      status: claim.status,
      version: claim.version,
      createdById: claim.createdById,
      createdBy: claim.createdBy,
      organizationId: claim.organizationId,
      createdAt: claim.createdAt.toISOString(),
      updatedAt: claim.updatedAt.toISOString(),
    });
  });

  // POST /claims/:id/pay - Pay claim (Finance only)
  fastify.post('/:id/pay', { preHandler: [requireRole([Role.FINANCE])] }, async (request, reply) => {
    const { id } = claimIdParamsSchema.parse(request.params);
    const body = transitionClaimSchema.parse(request.body);
    const { id: userId, role: userRole, organizationId } = request.user!;

    const claim = await claimService.payClaim({
      id,
      organizationId,
      userId,
      userRole,
      version: body.version,
      note: body.note,
    });

    return reply.status(200).send({
      id: claim.id,
      amount: Number(claim.amount),
      category: claim.category,
      description: claim.description,
      status: claim.status,
      version: claim.version,
      createdById: claim.createdById,
      createdBy: claim.createdBy,
      organizationId: claim.organizationId,
      createdAt: claim.createdAt.toISOString(),
      updatedAt: claim.updatedAt.toISOString(),
    });
  });
};
