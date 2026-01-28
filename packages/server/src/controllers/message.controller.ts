import { Response, NextFunction } from 'express';
import { messageService } from '../services/message.service.js';
import { sendSuccess } from '../utils/response.js';
import type { AuthenticatedRequest } from '../types/index.js';

export class MessageController {
  async list(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const conversationId = parseInt(req.params.id);
      const before = req.query.before ? parseInt(req.query.before as string) : undefined;
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);

      const { messages, hasMore } = await messageService.getMessages(
        conversationId,
        req.user!.id,
        before,
        limit
      );

      sendSuccess(res, {
        messages,
        pagination: {
          hasMore,
          oldestId: messages.length > 0 ? messages[messages.length - 1].id : null,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async delete(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const messageId = parseInt(req.params.id);
      await messageService.deleteMessage(messageId, req.user!.id);
      sendSuccess(res, null, 'Message deleted');
    } catch (error) {
      next(error);
    }
  }

  async markAsRead(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const conversationId = parseInt(req.params.id);
      const { messageId } = req.body;
      await messageService.markAsRead(conversationId, req.user!.id, messageId);
      sendSuccess(res, null, 'Marked as read');
    } catch (error) {
      next(error);
    }
  }
}

export const messageController = new MessageController();
