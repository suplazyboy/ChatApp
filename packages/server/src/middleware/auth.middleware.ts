import { Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/jwt.js';
import { sendError } from '../utils/response.js';
import type { AuthenticatedRequest } from '../types/index.js';

export function authenticate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      sendError(res, 'UNAUTHORIZED', 'No token provided', 401);
      return;
    }

    const token = authHeader.substring(7); // Remove 'Bearer '

    try {
      const payload = verifyAccessToken(token);
      req.user = payload;
      next();
    } catch (error: any) {
      if (error.name === 'TokenExpiredError') {
        sendError(res, 'TOKEN_EXPIRED', 'Token expired', 401);
        return;
      }
      sendError(res, 'INVALID_TOKEN', 'Invalid token', 401);
    }
  } catch (error) {
    next(error);
  }
}

// Optional authentication - doesn't fail if no token
export function optionalAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      try {
        const payload = verifyAccessToken(token);
        req.user = payload;
      } catch {
        // Ignore invalid token for optional auth
      }
    }

    next();
  } catch (error) {
    next(error);
  }
}
