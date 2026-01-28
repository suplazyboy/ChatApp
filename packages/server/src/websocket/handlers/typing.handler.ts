import { ClientManager } from '../managers/client.manager.js';
import { RoomManager } from '../managers/room.manager.js';
import type { AuthenticatedSocket } from '../index.js';

interface TypingPayload {
  conversationId: number;
}

export class TypingHandler {
  // Track typing timeouts to auto-stop
  private typingTimeouts: Map<string, NodeJS.Timeout> = new Map();

  constructor(
    private clientManager: ClientManager,
    private roomManager: RoomManager
  ) {}

  handleTyping(ws: AuthenticatedSocket, payload: TypingPayload, isTyping: boolean) {
    const { conversationId } = payload;
    const key = `${ws.userId}:${conversationId}`;

    // Clear existing timeout
    const existingTimeout = this.typingTimeouts.get(key);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
      this.typingTimeouts.delete(key);
    }

    // Broadcast typing status
    this.roomManager.broadcastToRoom(
      conversationId,
      {
        type: 'typing:status',
        payload: {
          conversationId,
          user: {
            id: ws.userId,
            username: ws.username,
          },
          isTyping,
        },
      },
      ws.userId // Exclude the sender
    );

    // Set auto-stop timeout if typing started
    if (isTyping) {
      const timeout = setTimeout(() => {
        this.typingTimeouts.delete(key);

        // Auto-broadcast stop typing
        this.roomManager.broadcastToRoom(
          conversationId,
          {
            type: 'typing:status',
            payload: {
              conversationId,
              user: {
                id: ws.userId,
                username: ws.username,
              },
              isTyping: false,
            },
          },
          ws.userId
        );
      }, 5000); // 5 seconds timeout

      this.typingTimeouts.set(key, timeout);
    }
  }

  // Clean up when user disconnects
  cleanup(userId: number) {
    // Clear all typing timeouts for this user
    for (const [key, timeout] of this.typingTimeouts.entries()) {
      if (key.startsWith(`${userId}:`)) {
        clearTimeout(timeout);
        this.typingTimeouts.delete(key);
      }
    }
  }
}
