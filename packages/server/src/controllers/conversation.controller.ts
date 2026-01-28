import { Response, NextFunction } from 'express';
import { conversationService } from '../services/conversation.service.js';
import { sendSuccess, sendPaginated } from '../utils/response.js';
import type { AuthenticatedRequest } from '../types/index.js';

export class ConversationController {
  async list(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);

      const { conversations, total } = await conversationService.getConversations(
        req.user!.id,
        page,
        limit
      );

      sendPaginated(res, conversations, { page, limit, total });
    } catch (error) {
      next(error);
    }
  }

  async getById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const conversationId = parseInt(req.params.id);
      const conversation = await conversationService.getConversationById(
        conversationId,
        req.user!.id
      );
      sendSuccess(res, { conversation });
    } catch (error) {
      next(error);
    }
  }

  async create(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { participantId } = req.body;
      const conversation = await conversationService.createPrivateConversation(
        req.user!.id,
        participantId
      );
      sendSuccess(res, { conversation }, 'Conversation created', 201);
    } catch (error) {
      next(error);
    }
  }
}

export const conversationController = new ConversationController();
