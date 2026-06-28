import { prisma } from '../config/db.js';
import { Session, User } from '@prisma/client';

export class SessionRepository {
  async create(id: string, userId: string, expiresAt: Date): Promise<Session> {
    return prisma.session.create({
      data: {
        id,
        userId,
        expiresAt,
      },
    });
  }

  async findById(id: string): Promise<(Session & { user: User }) | null> {
    return prisma.session.findUnique({
      where: { id },
      include: {
        user: true,
      },
    });
  }

  async delete(id: string): Promise<void> {
    await prisma.session.delete({
      where: { id },
    }).catch(() => {}); // ignore error if session already deleted
  }

  async deleteExpired(): Promise<number> {
    const result = await prisma.session.deleteMany({
      where: {
        expiresAt: {
          lt: new Date(),
        },
      },
    });
    return result.count;
  }
}
