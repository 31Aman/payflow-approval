import { prisma } from '../config/db.js';
import { Organization } from '@prisma/client';

export class OrganizationRepository {
  async findById(id: string): Promise<Organization | null> {
    return prisma.organization.findUnique({
      where: { id },
    });
  }

  async create(name: string): Promise<Organization> {
    return prisma.organization.create({
      data: { name },
    });
  }
}
