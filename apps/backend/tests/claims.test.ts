import { describe, it, expect, vi, beforeEach } from 'vitest';
import { buildApp } from '../src/app.js';
import { Role, ClaimStatus } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library.js';

// Hoist mock functions so they can be referenced inside vi.mock()
const mockFindById = vi.hoisted(() => vi.fn());
const mockFindAll = vi.hoisted(() => vi.fn());
const mockCreate = vi.hoisted(() => vi.fn());
const mockUpdate = vi.hoisted(() => vi.fn());
const mockUpdateStatusWithAudit = vi.hoisted(() => vi.fn());
const mockValidateSession = vi.hoisted(() => vi.fn());

vi.mock('../src/repositories/ExpenseClaimRepository.js', () => {
  return {
    ExpenseClaimRepository: vi.fn().mockImplementation(() => {
      return {
        findById: mockFindById,
        findAll: mockFindAll,
        create: mockCreate,
        update: mockUpdate,
        updateStatusWithAudit: mockUpdateStatusWithAudit,
      };
    }),
  };
});

vi.mock('../src/services/AuthService.js', () => {
  return {
    AuthService: vi.fn().mockImplementation(() => {
      return {
        validateSession: mockValidateSession,
      };
    }),
  };
});

const app = buildApp();

describe('Claims API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // Valid UUIDs
  const orgAId = 'a1c0d3a5-bc4c-4a37-b952-40df4ff025c8';
  const orgBId = 'b8f72c3d-f2e7-4b77-ba8e-5b1285223a10';

  const mockEmployeeA = {
    id: 'e1f82c3d-f2e7-4b77-ba8e-5b1285223a10',
    email: 'employee@orga.com',
    name: 'Alice Employee',
    role: Role.EMPLOYEE,
    organizationId: orgAId,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockManagerA = {
    id: 'f2f82c3d-f2e7-4b77-ba8e-5b1285223a10',
    email: 'manager@orga.com',
    name: 'Bob Manager',
    role: Role.MANAGER,
    organizationId: orgAId,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockFinanceA = {
    id: 'f3f82c3d-f2e7-4b77-ba8e-5b1285223a10',
    email: 'finance@orga.com',
    name: 'Charlie Finance',
    role: Role.FINANCE,
    organizationId: orgAId,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockEmployeeB = {
    id: 'e2f82c3d-f2e7-4b77-ba8e-5b1285223a10',
    email: 'employee@orgb.com',
    name: 'David Employee',
    role: Role.EMPLOYEE,
    organizationId: orgBId,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const claimOrgAId = 'c1f82c3d-f2e7-4b77-ba8e-5b1285223a10';

  const claimOrgA = {
    id: claimOrgAId,
    amount: new Decimal(200.00),
    category: 'MEALS',
    description: 'Org A dinner',
    status: ClaimStatus.DRAFT,
    version: 1,
    createdById: mockEmployeeA.id,
    organizationId: orgAId,
    createdAt: new Date(),
    updatedAt: new Date(),
    createdBy: {
      id: mockEmployeeA.id,
      name: mockEmployeeA.name,
      email: mockEmployeeA.email,
    },
  };

  // Helper to trigger authed requests
  const authedInject = async (user: any, injectOptions: any) => {
    mockValidateSession.mockResolvedValue(user);
    return app.inject({
      ...injectOptions,
      cookies: {
        sessionId: 'dummy-token',
      },
    });
  };

  describe('Tenant Isolation', () => {
    it('should NOT allow user from Org B to read claims of Org A', async () => {
      mockFindById.mockResolvedValue(claimOrgA);

      const response = await authedInject(mockEmployeeB, {
        method: 'GET',
        url: `/claims/${claimOrgAId}`,
      });

      expect(response.statusCode).toBe(403);
      expect(JSON.parse(response.body).error).toBe('Forbidden');
    });

    it('should NOT allow user from Org B to submit/modify claims of Org A', async () => {
      mockFindById.mockResolvedValue(claimOrgA);

      const response = await authedInject(mockEmployeeB, {
        method: 'POST',
        url: `/claims/${claimOrgAId}/submit`,
        payload: {
          version: 1,
        },
      });

      expect(response.statusCode).toBe(403);
      expect(JSON.parse(response.body).error).toBe('Forbidden');
    });
  });

  describe('Role-Based Authorization', () => {
    it('should NOT allow Employee to approve claims', async () => {
      mockFindById.mockResolvedValue({
        ...claimOrgA,
        status: ClaimStatus.SUBMITTED,
      });

      const response = await authedInject(mockEmployeeA, {
        method: 'POST',
        url: `/claims/${claimOrgAId}/approve`,
        payload: {
          version: 1,
        },
      });

      expect(response.statusCode).toBe(403);
      expect(JSON.parse(response.body).message).toContain('Role EMPLOYEE does not have permission');
    });

    it('should NOT allow Finance to approve claims', async () => {
      mockFindById.mockResolvedValue({
        ...claimOrgA,
        status: ClaimStatus.SUBMITTED,
      });

      const response = await authedInject(mockFinanceA, {
        method: 'POST',
        url: `/claims/${claimOrgAId}/approve`,
        payload: {
          version: 1,
        },
      });

      expect(response.statusCode).toBe(403);
      expect(JSON.parse(response.body).message).toContain('Role FINANCE does not have permission');
    });

    it('should NOT allow Manager to pay claims', async () => {
      mockFindById.mockResolvedValue({
        ...claimOrgA,
        status: ClaimStatus.APPROVED,
      });

      const response = await authedInject(mockManagerA, {
        method: 'POST',
        url: `/claims/${claimOrgAId}/pay`,
        payload: {
          version: 1,
        },
      });

      expect(response.statusCode).toBe(403);
      expect(JSON.parse(response.body).message).toContain('Role MANAGER does not have permission');
    });
  });

  describe('State Machine Transitions', () => {
    it('should fail when manager tries to approve a PAID claim (invalid transition)', async () => {
      mockFindById.mockResolvedValue({
        ...claimOrgA,
        status: ClaimStatus.PAID,
      });
      mockUpdateStatusWithAudit.mockRejectedValue(new Error('INVALID_STATE'));

      const response = await authedInject(mockManagerA, {
        method: 'POST',
        url: `/claims/${claimOrgAId}/approve`,
        payload: {
          version: 2,
        },
      });

      expect(response.statusCode).toBe(400);
      expect(JSON.parse(response.body).message).toBe('Invalid claim state transition requested');
    });

    it('should fail when finance tries to pay a REJECTED claim (invalid transition)', async () => {
      mockFindById.mockResolvedValue({
        ...claimOrgA,
        status: ClaimStatus.REJECTED,
      });
      mockUpdateStatusWithAudit.mockRejectedValue(new Error('INVALID_STATE'));

      const response = await authedInject(mockFinanceA, {
        method: 'POST',
        url: `/claims/${claimOrgAId}/pay`,
        payload: {
          version: 2,
        },
      });

      expect(response.statusCode).toBe(400);
      expect(JSON.parse(response.body).message).toBe('Invalid claim state transition requested');
    });
  });

  describe('Concurrency & Optimistic Locking', () => {
    it('should return 409 Conflict if claim version has changed (concurrency collision)', async () => {
      mockFindById.mockResolvedValue({
        ...claimOrgA,
        status: ClaimStatus.SUBMITTED,
      });
      mockUpdateStatusWithAudit.mockRejectedValue(new Error('CONCURRENCY_ERROR'));

      const response = await authedInject(mockManagerA, {
        method: 'POST',
        url: `/claims/${claimOrgAId}/approve`,
        payload: {
          version: 1, // outdated version
        },
      });

      expect(response.statusCode).toBe(409);
      expect(JSON.parse(response.body).error).toBe('Conflict');
      expect(JSON.parse(response.body).message).toContain('modified by another request');
    });
  });
});
