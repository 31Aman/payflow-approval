import { prisma } from '../config/db.js';
import { User, Role } from '@prisma/client';

export class UserRepository {
  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { email },
    });
  }

  async findById(id: string, organizationId: string): Promise<User | null> {
    return prisma.user.findFirst({
      where: {
        id,
        organizationId,
      },
    });
  }

  async create(data: {
    email: string;
    passwordHash: string;
    name: string;
    role: Role;
    organizationId: string;
  }): Promise<User> {
    return prisma.user.create({
      data,
    });
  }
}
