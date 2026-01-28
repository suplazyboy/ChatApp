import { db } from '../config/database.js';
import { AppError } from '../utils/errors.js';
import { hashPassword, comparePassword } from '../utils/password.js';
import type { User } from '../types/index.js';

export interface UpdateProfileInput {
  nickname?: string;
  avatar?: string;
}

export class UserService {
  async searchUsers(
    query: string,
    excludeUserId: number,
    page: number = 1,
    limit: number = 20
  ): Promise<{ users: Omit<User, 'password_hash'>[]; total: number }> {
    const offset = (page - 1) * limit;

    const users = await db.query<User>(
      `SELECT id, username, email, avatar, nickname, status, last_seen_at, created_at
       FROM users
       WHERE id != ? AND (username LIKE ? OR nickname LIKE ? OR email LIKE ?)
       ORDER BY username
       LIMIT ? OFFSET ?`,
      [excludeUserId, `%${query}%`, `%${query}%`, `%${query}%`, limit, offset]
    );

    const countResult = await db.queryOne<{ count: number }>(
      `SELECT COUNT(*) as count
       FROM users
       WHERE id != ? AND (username LIKE ? OR nickname LIKE ? OR email LIKE ?)`,
      [excludeUserId, `%${query}%`, `%${query}%`, `%${query}%`]
    );

    return {
      users,
      total: countResult?.count || 0,
    };
  }

  async getUserById(userId: number): Promise<Omit<User, 'password_hash'>> {
    const user = await db.queryOne<User>(
      `SELECT id, username, email, avatar, nickname, status, last_seen_at, created_at
       FROM users WHERE id = ?`,
      [userId]
    );

    if (!user) {
      throw new AppError('User not found', 'USER_NOT_FOUND', 404);
    }

    return user;
  }

  async updateProfile(userId: number, data: UpdateProfileInput): Promise<Omit<User, 'password_hash'>> {
    const updates: string[] = [];
    const values: any[] = [];

    if (data.nickname !== undefined) {
      updates.push('nickname = ?');
      values.push(data.nickname);
    }

    if (data.avatar !== undefined) {
      updates.push('avatar = ?');
      values.push(data.avatar);
    }

    if (updates.length === 0) {
      return this.getUserById(userId);
    }

    values.push(userId);

    await db.update(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
      values
    );

    return this.getUserById(userId);
  }

  async updatePassword(userId: number, oldPassword: string, newPassword: string): Promise<void> {
    const user = await db.queryOne<User>(
      'SELECT password_hash FROM users WHERE id = ?',
      [userId]
    );

    if (!user) {
      throw new AppError('User not found', 'USER_NOT_FOUND', 404);
    }

    const isValid = await comparePassword(oldPassword, user.password_hash!);
    if (!isValid) {
      throw new AppError('Current password is incorrect', 'INVALID_PASSWORD', 400);
    }

    const newHash = await hashPassword(newPassword);
    await db.update(
      'UPDATE users SET password_hash = ? WHERE id = ?',
      [newHash, userId]
    );
  }

  async updateStatus(userId: number, status: 'online' | 'offline' | 'away' | 'busy'): Promise<void> {
    await db.update(
      'UPDATE users SET status = ?, last_seen_at = NOW() WHERE id = ?',
      [status, userId]
    );
  }
}

export const userService = new UserService();
