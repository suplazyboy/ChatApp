import { Request, Response, NextFunction } from 'express';
import { userService } from '../services/user.service.js';
import { sendSuccess, sendPaginated } from '../utils/response.js';
import type { AuthenticatedRequest } from '../types/index.js';

export class UserController {
  async search(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = (req.query.q as string) || '';
      const page = parseInt(req.query.page as string) || 1;
      const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);

      const { users, total } = await userService.searchUsers(
        query,
        req.user!.id,
        page,
        limit
      );

      sendPaginated(res, users, { page, limit, total });
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = parseInt(req.params.id);
      const user = await userService.getUserById(userId);
      sendSuccess(res, { user });
    } catch (error) {
      next(error);
    }
  }

  async updateProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = await userService.updateProfile(req.user!.id, req.body);
      sendSuccess(res, { user }, 'Profile updated');
    } catch (error) {
      next(error);
    }
  }

  async updatePassword(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { oldPassword, newPassword } = req.body;
      await userService.updatePassword(req.user!.id, oldPassword, newPassword);
      sendSuccess(res, null, 'Password updated');
    } catch (error) {
      next(error);
    }
  }
}

export const userController = new UserController();
