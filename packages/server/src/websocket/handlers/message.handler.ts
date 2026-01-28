import { WebSocket } from 'ws';
import { messageService } from '../../services/message.service.js';
import { conversationService } from '../../services/conversation.service.js';
import { ClientManager } from '../managers/client.manager.js';
import { RoomManager } from '../managers/room.manager.js';
import type { AuthenticatedSocket } from '../index.js';
import type { MessageType } from '../../types/index.js';

interface SendMessagePayload {
  conversationId: number;
  type: MessageType;
  content?: string;
  fileId?: number;
  replyToId?: number;
}

export class MessageHandler {
  constructor(
    private clientManager: ClientManager,
    private roomManager: RoomManager
  ) {}

  async handleSend(ws: AuthenticatedSocket, payload: SendMessagePayload, requestId: string) {
    const { conversationId, type, content, fileId, replyToId } = payload;

    try {
      // Send message
      const message = await messageService.sendMessage({
        conversationId,
        senderId: ws.userId,
        type,
        content,
        fileId,
        replyToId,
      });

      // Send acknowledgment to sender
      this.sendAck(ws, requestId, true, {
        messageId: message.id,
        createdAt: message.createdAt,
      });

      // Broadcast to conversation room (excluding sender)
      this.roomManager.broadcastToRoom(
        conversationId,
        {
          type: 'message:new',
          payload: message,
        },
        ws.userId
      );

      // Also send to sender's other devices
      const senderClients = this.clientManager.getClients(ws.userId);
      if (senderClients) {
        senderClients.forEach((client) => {
          if (client !== ws && client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify({
              type: 'message:new',
              payload: message,
            }));
          }
        });
      }

      // Send to offline users (they're not in the room)
      const members = await conversationService.getConversationMembers(conversationId);
      for (const memberId of members) {
        if (memberId !== ws.userId && !this.roomManager.isUserInRoom(conversationId, memberId)) {
          this.clientManager.sendToUser(memberId, {
            type: 'message:new',
            payload: message,
          });
        }
      }
    } catch (error: any) {
      console.error('Send message error:', error);
      this.sendAck(ws, requestId, false, null, error.message || 'Failed to send message');
    }
  }

  async handleRead(ws: AuthenticatedSocket, payload: { conversationId: number; messageId: number }) {
    const { conversationId, messageId } = payload;

    try {
      await messageService.markAsRead(conversationId, ws.userId, messageId);

      // Notify message senders
      const members = await conversationService.getConversationMembers(conversationId);
      const readReceipt = {
        type: 'message:read:receipt',
        payload: {
          conversationId,
          messageId,
          readBy: {
            userId: ws.userId,
            readAt: new Date().toISOString(),
          },
        },
      };

      for (const memberId of members) {
        if (memberId !== ws.userId) {
          this.clientManager.sendToUser(memberId, readReceipt);
        }
      }
    } catch (error) {
      console.error('Mark as read error:', error);
    }
  }

  async handleDelete(ws: AuthenticatedSocket, payload: { messageId: number }, requestId: string) {
    const { messageId } = payload;

    try {
      // Get message info before deleting
      const message = await messageService.getMessageById(messageId);

      await messageService.deleteMessage(messageId, ws.userId);

      this.sendAck(ws, requestId, true, { messageId });

      // Notify conversation members
      this.roomManager.broadcastToRoom(
        message.conversationId,
        {
          type: 'message:deleted',
          payload: {
            conversationId: message.conversationId,
            messageId,
            deletedBy: ws.userId,
          },
        },
        ws.userId
      );
    } catch (error: any) {
      console.error('Delete message error:', error);
      this.sendAck(ws, requestId, false, null, error.message || 'Failed to delete message');
    }
  }

  private sendAck(ws: WebSocket, requestId: string, success: boolean, data: any, error?: string) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'ack',
        payload: { requestId, success, data, error },
      }));
    }
  }
}
