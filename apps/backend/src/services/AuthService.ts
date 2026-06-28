import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { User } from '@prisma/client';
import { UserRepository } from '../repositories/UserRepository.js';
import { SessionRepository } from '../repositories/SessionRepository.js';

export class AuthService {
  private userRepo: UserRepository;
  private sessionRepo: SessionRepository;

  constructor() {
    this.userRepo = new UserRepository();
    this.sessionRepo = new SessionRepository();
  }

  async login(
    email: string,
    passwordPlain: string
  ): Promise<{ sessionToken: string; expiresAt: Date; user: User }> {
    const user = await this.userRepo.findByEmail(email);
    if (!user) {
      throw new Error('INVALID_CREDENTIALS');
    }

    const isMatch = await bcrypt.compare(passwordPlain, user.passwordHash);
    if (!isMatch) {
      throw new Error('INVALID_CREDENTIALS');
    }

    // Generate secure 32-byte session token
    const sessionToken = crypto.randomBytes(32).toString('hex');
    // Set cookie expiry for 24 hours
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await this.sessionRepo.create(sessionToken, user.id, expiresAt);

    return {
      sessionToken,
      expiresAt,
      user,
    };
  }

  async logout(sessionToken: string): Promise<void> {
    await this.sessionRepo.delete(sessionToken);
  }

  async validateSession(sessionToken: string): Promise<User | null> {
    const session = await this.sessionRepo.findById(sessionToken);
    if (!session) {
      return null;
    }

    // Check if session has expired
    if (session.expiresAt.getTime() < Date.now()) {
      await this.sessionRepo.delete(sessionToken);
      return null;
    }

    return session.user;
  }
}
