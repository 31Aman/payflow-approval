import { ExpenseClaim, ClaimStatus, Role } from '@prisma/client';
import { ExpenseClaimRepository, ClaimWithCreator } from '../repositories/ExpenseClaimRepository.js';

export class ExpenseClaimService {
  private claimRepo: ExpenseClaimRepository;

  constructor() {
    this.claimRepo = new ExpenseClaimRepository();
  }

  async createClaim(data: {
    amount: number;
    category: string;
    description: string;
    createdById: string;
    organizationId: string;
    userRole: Role;
  }): Promise<ClaimWithCreator> {
    if (data.userRole !== Role.EMPLOYEE) {
      throw new Error('UNAUTHORIZED_ROLE');
    }

    if (data.amount <= 0) {
      throw new Error('INVALID_AMOUNT');
    }
    if (data.amount > 1000000) {
      throw new Error('AMOUNT_TOO_HIGH');
    }

    const validCategories = ['TRAVEL', 'MEALS', 'EQUIPMENT', 'SERVICES', 'OTHER'];
    if (!validCategories.includes(data.category)) {
      throw new Error('INVALID_CATEGORY');
    }

    return this.claimRepo.create({
      amount: data.amount,
      category: data.category,
      description: data.description,
      createdById: data.createdById,
      organizationId: data.organizationId,
    });
  }

  async getClaimById(
    id: string,
    organizationId: string,
    userId: string,
    userRole: Role
  ): Promise<ClaimWithCreator> {
    const claim = await this.claimRepo.findById(id, organizationId);
    if (!claim) {
      throw new Error('NOT_FOUND');
    }

    // Employees can only view their own claims
    if (userRole === Role.EMPLOYEE && claim.createdById !== userId) {
      throw new Error('FORBIDDEN_CLAIM_ACCESS');
    }

    return claim;
  }

  async listClaims(params: {
    organizationId: string;
    userId: string;
    userRole: Role;
    status?: ClaimStatus;
    page?: number;
    limit?: number;
  }): Promise<{ claims: ClaimWithCreator[]; total: number }> {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const offset = (page - 1) * limit;

    const filters: any = {
      limit,
      offset,
    };

    if (params.status) {
      filters.status = params.status;
    }

    // Employees can only list their own claims
    if (params.userRole === Role.EMPLOYEE) {
      filters.createdById = params.userId;
    }

    return this.claimRepo.findAll(params.organizationId, filters);
  }

  async editDraftClaim(params: {
    id: string;
    organizationId: string;
    userId: string;
    userRole: Role;
    amount?: number;
    category?: string;
    description?: string;
    version: number;
  }): Promise<ClaimWithCreator> {
    if (params.userRole !== Role.EMPLOYEE) {
      throw new Error('UNAUTHORIZED_ROLE');
    }

    const claim = await this.claimRepo.findById(params.id, params.organizationId);
    if (!claim) {
      throw new Error('NOT_FOUND');
    }

    if (claim.createdById !== params.userId) {
      throw new Error('FORBIDDEN');
    }

    if (claim.status !== ClaimStatus.DRAFT) {
      throw new Error('INVALID_STATE');
    }

    if (params.amount !== undefined) {
      if (params.amount <= 0) throw new Error('INVALID_AMOUNT');
      if (params.amount > 1000000) throw new Error('AMOUNT_TOO_HIGH');
    }

    if (params.category !== undefined) {
      const validCategories = ['TRAVEL', 'MEALS', 'EQUIPMENT', 'SERVICES', 'OTHER'];
      if (!validCategories.includes(params.category)) throw new Error('INVALID_CATEGORY');
    }

    return this.claimRepo.update(
      params.id,
      params.organizationId,
      {
        amount: params.amount,
        category: params.category,
        description: params.description,
      },
      params.version
    );
  }

  async submitClaim(params: {
    id: string;
    organizationId: string;
    userId: string;
    userRole: Role;
    version: number;
    note?: string;
  }): Promise<ClaimWithCreator> {
    if (params.userRole !== Role.EMPLOYEE) {
      throw new Error('UNAUTHORIZED_ROLE');
    }

    const claim = await this.claimRepo.findById(params.id, params.organizationId);
    if (!claim) {
      throw new Error('NOT_FOUND');
    }

    if (claim.createdById !== params.userId) {
      throw new Error('FORBIDDEN');
    }

    return this.claimRepo.updateStatusWithAudit({
      id: params.id,
      organizationId: params.organizationId,
      expectedVersion: params.version,
      oldStatus: ClaimStatus.DRAFT,
      newStatus: ClaimStatus.SUBMITTED,
      userId: params.userId,
      note: params.note,
    });
  }

  async approveClaim(params: {
    id: string;
    organizationId: string;
    userId: string;
    userRole: Role;
    version: number;
    note?: string;
  }): Promise<ClaimWithCreator> {
    if (params.userRole !== Role.MANAGER) {
      throw new Error('UNAUTHORIZED_ROLE');
    }

    return this.claimRepo.updateStatusWithAudit({
      id: params.id,
      organizationId: params.organizationId,
      expectedVersion: params.version,
      oldStatus: ClaimStatus.SUBMITTED,
      newStatus: ClaimStatus.APPROVED,
      userId: params.userId,
      note: params.note,
    });
  }

  async rejectClaim(params: {
    id: string;
    organizationId: string;
    userId: string;
    userRole: Role;
    version: number;
    note?: string;
  }): Promise<ClaimWithCreator> {
    if (params.userRole !== Role.MANAGER) {
      throw new Error('UNAUTHORIZED_ROLE');
    }

    return this.claimRepo.updateStatusWithAudit({
      id: params.id,
      organizationId: params.organizationId,
      expectedVersion: params.version,
      oldStatus: ClaimStatus.SUBMITTED,
      newStatus: ClaimStatus.REJECTED,
      userId: params.userId,
      note: params.note,
    });
  }

  async payClaim(params: {
    id: string;
    organizationId: string;
    userId: string;
    userRole: Role;
    version: number;
    note?: string;
  }): Promise<ClaimWithCreator> {
    if (params.userRole !== Role.FINANCE) {
      throw new Error('UNAUTHORIZED_ROLE');
    }

    return this.claimRepo.updateStatusWithAudit({
      id: params.id,
      organizationId: params.organizationId,
      expectedVersion: params.version,
      oldStatus: ClaimStatus.APPROVED,
      newStatus: ClaimStatus.PAID,
      userId: params.userId,
      note: params.note,
    });
  }
}
