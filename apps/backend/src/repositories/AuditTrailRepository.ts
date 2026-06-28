import { prisma } from '../config/db.js';
import { AuditTrail, ClaimStatus } from '@prisma/client';

export interface AuditTrailWithUser extends AuditTrail {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

export class AuditTrailRepository {
  async create(data: {
    expenseClaimId: string;
    oldStatus: ClaimStatus | null;
    newStatus: ClaimStatus;
    userId: string;
    note?: string;
  }): Promise<AuditTrail> {
    return prisma.auditTrail.create({
      data: {
        expenseClaimId: data.expenseClaimId,
        oldStatus: data.oldStatus,
        newStatus: data.newStatus,
        userId: data.userId,
        note: data.note || null,
      },
    });
  }

  async findByClaimId(
    expenseClaimId: string,
    organizationId: string
  ): Promise<AuditTrailWithUser[]> {
    return prisma.auditTrail.findMany({
      where: {
        expenseClaimId,
        expenseClaim: {
          organizationId, // enforce tenant isolation
        },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
    }) as Promise<AuditTrailWithUser[]>;
  }
}
