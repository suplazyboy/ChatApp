import { WebSocket } from 'ws';
import { db } from '../../config/database.js';
import type { AuthenticatedSocket } from '../index.js';

export class RoomManager {
  // conversationId -> Set of WebSocket connections
  private rooms: Map<number, Set<AuthenticatedSocket>> = new Map();

  // Join a conversation room
  joinRoom(conversationId: number, ws: AuthenticatedSocket) {
    if (!this.rooms.has(conversationId)) {
      this.rooms.set(conversationId, new Set());
    }
    this.rooms.get(conversationId)!.add(ws);
  }

  // Leave a conversation room
  leaveRoom(conversationId: number, ws: AuthenticatedSocket) {
    const room = this.rooms.get(conversationId);
    if (room) {
      room.delete(ws);
      if (room.size === 0) {
        this.rooms.delete(conversationId);
      }
    }
  }

  // Leave all rooms (on disconnect)
  leaveAllRooms(ws: AuthenticatedSocket) {
    this.rooms.forEach((sockets, conversationId) => {
      if (sockets.has(ws)) {
        sockets.delete(ws);
        if (sockets.size === 0) {
          this.rooms.delete(conversationId);
        }
      }
    });
  }

  // Broadcast message to all connections in a room
  broadcastToRoom(conversationId: number, message: any, excludeUserId?: number) {
    const room = this.rooms.get(conversationId);
    if (room) {
      const data = JSON.stringify(message);
      room.forEach((ws) => {
        if (ws.readyState === WebSocket.OPEN && ws.userId !== excludeUserId) {
          ws.send(data);
        }
      });
    }
  }

  // Join user to all their conversation rooms
  async joinUserRooms(userId: number, ws: AuthenticatedSocket) {
    // Get all conversations the user is part of
    const conversations = await db.query<{ id: number }>(
      `SELECT c.id
       FROM conversations c
       LEFT JOIN group_members gm ON c.group_id = gm.group_id
       WHERE (c.type = 'private' AND (c.participant1_id = ? OR c.participant2_id = ?))
          OR (c.type = 'group' AND gm.user_id = ?)`,
      [userId, userId, userId]
    );

    for (const conv of conversations) {
      this.joinRoom(conv.id, ws);
    }
  }

  // Get all connections in a room
  getRoomConnections(conversationId: number): Set<AuthenticatedSocket> | undefined {
    return this.rooms.get(conversationId);
  }

  // Get room size
  getRoomSize(conversationId: number): number {
    return this.rooms.get(conversationId)?.size || 0;
  }

  // Check if user is in room
  isUserInRoom(conversationId: number, userId: number): boolean {
    const room = this.rooms.get(conversationId);
    if (!room) return false;

    for (const ws of room) {
      if (ws.userId === userId) return true;
    }
    return false;
  }
}
