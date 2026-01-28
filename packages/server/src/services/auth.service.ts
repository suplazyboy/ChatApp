import { db } from '../config/database.js';
import { hashPassword, comparePassword } from '../utils/password.js';
import { generateTokens, verifyRefreshToken, TokenPair } from '../utils/jwt.js';
import { AppError } from '../utils/errors.js';
import type { User, UserPayload } from '../types/index.js';

export interface AuthResult {
  user: Omit<User, 'password_hash'>;
  tokens: TokenPair;
}

export class AuthService {
  async register(username: string, email: string, password: string): Promise<AuthResult> {
    // Check if user exists
    const existingUser = await db.queryOne<User>(
      'SELECT id FROM users WHERE email = ? OR username = ?',
      [email, username]
    );

    if (existingUser) {
      throw new AppError('Username or email already exists', 'USER_EXISTS', 409);
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Create user
    const result = await db.insert(
      'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
      [username, email, passwordHash]
    );

    const user = {
      id: result.insertId,
      username,
      email,
      avatar: null,
      nickname: null,
      status: 'offline' as const,
      last_seen_at: new Date(),
      created_at: new Date(),
      updated_at: new Date(),
    };

    // Generate tokens
    const tokens = generateTokens({ id: user.id, username, email });

    return { user, tokens };
  }

  async login(email: string, password: string): Promise<AuthResult> {
    // Find user
    const user = await db.queryOne<User>(
      'SELECT * FROM users WHERE email = ?',
      [email]
    );

    if (!user) {
      throw new AppError('Invalid email or password', 'INVALID_CREDENTIALS', 401);
    }

    // Verify password
    const isValid = await comparePassword(password, user.password_hash!);
    if (!isValid) {
      throw new AppError('Invalid email or password', 'INVALID_CREDENTIALS', 401);
    }

    // Update status to online
    await db.update(
      'UPDATE users SET status = ?, last_seen_at = NOW() WHERE id = ?',
      ['online', user.id]
    );

    // Generate tokens
    const tokens = generateTokens({
      id: user.id,
      username: user.username,
      email: user.email,
    });

    // Remove password_hash from response
    const { password_hash, ...userWithoutPassword } = user;

    return {
      user: { ...userWithoutPassword, status: 'online' },
      tokens,
    };
  }

  async refreshToken(refreshToken: string): Promise<TokenPair> {
    try {
      const decoded = verifyRefreshToken(refreshToken);

      // Get user
      const user = await db.queryOne<User>(
        'SELECT id, username, email FROM users WHERE id = ?',
        [decoded.id]
      );

      if (!user) {
        throw new AppError('User not found', 'USER_NOT_FOUND', 404);
      }

      return generateTokens({
        id: user.id,
        username: user.username,
        email: user.email,
      });
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError('Invalid refresh token', 'INVALID_REFRESH_TOKEN', 401);
    }
  }

  async logout(userId: number): Promise<void> {
    await db.update(
      'UPDATE users SET status = ?, last_seen_at = NOW() WHERE id = ?',
      ['offline', userId]
    );
  }

  async getCurrentUser(userId: number): Promise<Omit<User, 'password_hash'>> {
    const user = await db.queryOne<User>(
      'SELECT id, username, email, avatar, nickname, status, last_seen_at, created_at, updated_at FROM users WHERE id = ?',
      [userId]
    );

    if (!user) {
      throw new AppError('User not found', 'USER_NOT_FOUND', 404);
    }

    return user;
  }
}

export const authService = new AuthService();
