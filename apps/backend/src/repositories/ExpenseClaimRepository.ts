import { prisma } from '../config/db.js';
import { ExpenseClaim, ClaimStatus, AuditTrail, User } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library.js';

export interface ClaimWithCreator extends ExpenseClaim {
  createdBy: {
    id: string;
    name: string;
    email: string;
  };
}

export class ExpenseClaimRepository {
  async create(data: {
    amount: number;
    category: string;
    description: string;
    createdById: string;
    organizationId: string;
  }): Promise<ClaimWithCreator> {
    return prisma.expenseClaim.create({
      data: {
        amount: new Decimal(data.amount),
        category: data.category,
        description: data.description,
        status: ClaimStatus.DRAFT,
        version: 1,
        createdById: data.createdById,
        organizationId: data.organizationId,
      },
      include: {
        createdBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    }) as Promise<ClaimWithCreator>;
  }

  async findById(id: string, organizationId: string): Promise<ClaimWithCreator | null> {
    return prisma.expenseClaim.findFirst({
      where: {
        id,
        organizationId,
      },
      include: {
        createdBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    }) as Promise<ClaimWithCreator | null>;
  }

  async findAll(
    organizationId: string,
    filters: {
      status?: ClaimStatus;
      createdById?: string;
      limit?: number;
      offset?: number;
    }
  ): Promise<{ claims: ClaimWithCreator[]; total: number }> {
    const where: any = { organizationId };

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.createdById) {
      where.createdById = filters.createdById;
    }

    const limit = filters.limit ?? 20;
    const offset = filters.offset ?? 0;

    const [claims, total] = await prisma.$transaction([
      prisma.expenseClaim.findMany({
        where,
        include: {
          createdBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
        take: limit,
        skip: offset,
      }),
      prisma.expenseClaim.count({ where }),
    ]);

    return {
      claims: claims as ClaimWithCreator[],
      total,
    };
  }

  async update(
    id: string,
    organizationId: string,
    data: {
      amount?: number;
      category?: string;
      description?: string;
    },
    expectedVersion: number
  ): Promise<ClaimWithCreator> {
    const updateData: any = {};
    if (data.amount !== undefined) updateData.amount = new Decimal(data.amount);
    if (data.category !== undefined) updateData.category = data.category;
    if (data.description !== undefined) updateData.description = data.description;

    return prisma.$transaction(async (tx) => {
      // Optimistic locking check
      const claim = await tx.expenseClaim.findFirst({
        where: { id, organizationId },
      });

      if (!claim) {
        throw new Error('NOT_FOUND');
      }

      if (claim.version !== expectedVersion) {
        throw new Error('CONCURRENCY_ERROR');
      }

      // Draft claims can be edited
      if (claim.status !== ClaimStatus.DRAFT) {
        throw new Error('INVALID_STATE');
      }

      return tx.expenseClaim.update({
        where: { id },
        data: {
          ...updateData,
          version: { increment: 1 },
        },
        include: {
          createdBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });
    }) as Promise<ClaimWithCreator>;
  }

  async updateStatusWithAudit(params: {
    id: string;
    organizationId: string;
    expectedVersion: number;
    oldStatus: ClaimStatus;
    newStatus: ClaimStatus;
    userId: string;
    note?: string;
  }): Promise<ClaimWithCreator> {
    const { id, organizationId, expectedVersion, oldStatus, newStatus, userId, note } = params;

    return prisma.$transaction(async (tx) => {
      // 1. Fetch current claim status & version under lock
      const claim = await tx.expenseClaim.findFirst({
        where: { id, organizationId },
      });

      if (!claim) {
        throw new Error('NOT_FOUND');
      }

      if (claim.status !== oldStatus) {
        throw new Error('INVALID_STATE');
      }

      if (claim.version !== expectedVersion) {
        throw new Error('CONCURRENCY_ERROR');
      }

      // 2. Perform the update
      const updatedClaim = await tx.expenseClaim.update({
        where: { id },
        data: {
          status: newStatus,
          version: { increment: 1 },
        },
        include: {
          createdBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      // 3. Create Audit Trail record
      await tx.auditTrail.create({
        data: {
          expenseClaimId: id,
          oldStatus,
          newStatus,
          userId,
          note: note || null,
        },
      });

      return updatedClaim;
    }) as Promise<ClaimWithCreator>;
  }
}
