import { Response, NextFunction } from 'express';
import { groupService } from '../services/group.service.js';
import { sendSuccess } from '../utils/response.js';
import type { AuthenticatedRequest } from '../types/index.js';

export class GroupController {
  async create(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await groupService.createGroup(req.user!.id, req.body);
      sendSuccess(res, result, 'Group created', 201);
    } catch (error) {
      next(error);
    }
  }

  async getById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const groupId = parseInt(req.params.id);
      const group = await groupService.getGroupById(groupId);
      sendSuccess(res, { group });
    } catch (error) {
      next(error);
    }
  }

  async update(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const groupId = parseInt(req.params.id);
      const group = await groupService.updateGroup(groupId, req.user!.id, req.body);
      sendSuccess(res, { group }, 'Group updated');
    } catch (error) {
      next(error);
    }
  }

  async delete(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const groupId = parseInt(req.params.id);
      await groupService.deleteGroup(groupId, req.user!.id);
      sendSuccess(res, null, 'Group deleted');
    } catch (error) {
      next(error);
    }
  }

  async getMembers(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const groupId = parseInt(req.params.id);
      const members = await groupService.getGroupMembers(groupId);
      sendSuccess(res, { members });
    } catch (error) {
      next(error);
    }
  }

  async addMember(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const groupId = parseInt(req.params.id);
      const { userId } = req.body;
      await groupService.addMember(groupId, userId, req.user!.id);
      sendSuccess(res, null, 'Member added', 201);
    } catch (error) {
      next(error);
    }
  }

  async removeMember(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const groupId = parseInt(req.params.id);
      const userId = parseInt(req.params.userId);
      await groupService.removeMember(groupId, userId, req.user!.id);
      sendSuccess(res, null, 'Member removed');
    } catch (error) {
      next(error);
    }
  }

  async updateMemberRole(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const groupId = parseInt(req.params.id);
      const userId = parseInt(req.params.userId);
      const { role } = req.body;
      await groupService.updateMemberRole(groupId, userId, role, req.user!.id);
      sendSuccess(res, null, 'Role updated');
    } catch (error) {
      next(error);
    }
  }

  async leave(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const groupId = parseInt(req.params.id);
      await groupService.leaveGroup(groupId, req.user!.id);
      sendSuccess(res, null, 'Left group');
    } catch (error) {
      next(error);
    }
  }

  async joinByInviteCode(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { inviteCode } = req.params;
      const result = await groupService.joinByInviteCode(inviteCode, req.user!.id);
      sendSuccess(res, result, 'Joined group');
    } catch (error) {
      next(error);
    }
  }
}

export const groupController = new GroupController();
