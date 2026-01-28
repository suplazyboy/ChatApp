import { WebSocket } from 'ws';
import { db } from '../../config/database.js';
import type { AuthenticatedSocket } from '../index.js';

export class ClientManager {
  // userId -> Set of WebSocket connections (supports multiple devices)
  private clients: Map<number, Set<AuthenticatedSocket>> = new Map();

  addClient(userId: number, ws: AuthenticatedSocket) {
    if (!this.clients.has(userId)) {
      this.clients.set(userId, new Set());
    }
    this.clients.get(userId)!.add(ws);
  }

  removeClient(userId: number, ws: AuthenticatedSocket) {
    const userClients = this.clients.get(userId);
    if (userClients) {
      userClients.delete(ws);
      if (userClients.size === 0) {
        this.clients.delete(userId);
      }
    }
  }

  getClients(userId: number): Set<AuthenticatedSocket> | undefined {
    return this.clients.get(userId);
  }

  isOnline(userId: number): boolean {
    const clients = this.clients.get(userId);
    return clients !== undefined && clients.size > 0;
  }

  // Send message to all connections of a user
  sendToUser(userId: number, message: any) {
    const clients = this.clients.get(userId);
    if (clients) {
      const data = JSON.stringify(message);
      clients.forEach((ws) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(data);
        }
      });
    }
  }

  // Send to multiple users
  sendToUsers(userIds: number[], message: any) {
    userIds.forEach((userId) => this.sendToUser(userId, message));
  }

  // Get all contacts of a user (private chat partners + group members)
  async getUserContacts(userId: number): Promise<number[]> {
    const result = await db.query<{ contact_id: number }>(
      `SELECT DISTINCT
        CASE
          WHEN c.participant1_id = ? THEN c.participant2_id
          ELSE c.participant1_id
        END as contact_id
       FROM conversations c
       WHERE c.type = 'private'
         AND (c.participant1_id = ? OR c.participant2_id = ?)
         AND CASE
           WHEN c.participant1_id = ? THEN c.participant2_id
           ELSE c.participant1_id
         END IS NOT NULL
       UNION
       SELECT DISTINCT gm2.user_id as contact_id
       FROM group_members gm1
       JOIN group_members gm2 ON gm1.group_id = gm2.group_id
       WHERE gm1.user_id = ? AND gm2.user_id != ?`,
      [userId, userId, userId, userId, userId, userId]
    );

    return result.map((r) => r.contact_id);
  }

  // Get all online users
  getOnlineUsers(): number[] {
    return Array.from(this.clients.keys());
  }

  // Get connection count for a user
  getConnectionCount(userId: number): number {
    return this.clients.get(userId)?.size || 0;
  }
}
