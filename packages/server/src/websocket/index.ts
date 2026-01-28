import { WebSocket, WebSocketServer } from 'ws';
import { Server } from 'http';
import { URL } from 'url';
import { verifyAccessToken } from '../utils/jwt.js';
import { ClientManager } from './managers/client.manager.js';
import { RoomManager } from './managers/room.manager.js';
import { MessageHandler } from './handlers/message.handler.js';
import { TypingHandler } from './handlers/typing.handler.js';
import { db } from '../config/database.js';

export interface AuthenticatedSocket extends WebSocket {
  userId: number;
  username: string;
  isAlive: boolean;
}

export class WebSocketService {
  private wss: WebSocketServer;
  private clientManager: ClientManager;
  private roomManager: RoomManager;
  private messageHandler: MessageHandler;
  private typingHandler: TypingHandler;
  private heartbeatInterval: NodeJS.Timeout;

  constructor(server: Server) {
    this.wss = new WebSocketServer({ server, path: '/ws' });
    this.clientManager = new ClientManager();
    this.roomManager = new RoomManager();
    this.messageHandler = new MessageHandler(this.clientManager, this.roomManager);
    this.typingHandler = new TypingHandler(this.clientManager, this.roomManager);

    this.init();
  }

  private init() {
    this.wss.on('connection', async (ws: AuthenticatedSocket, req) => {
      try {
        // Get token from URL
        const url = new URL(req.url!, `http://${req.headers.host}`);
        const token = url.searchParams.get('token');

        if (!token) {
          ws.close(4001, 'Unauthorized');
          return;
        }

        // Verify token
        const user = verifyAccessToken(token);
        ws.userId = user.id;
        ws.username = user.username;
        ws.isAlive = true;

        // Register client
        this.clientManager.addClient(user.id, ws);

        // Join user's conversation rooms
        await this.roomManager.joinUserRooms(user.id, ws);

        // Send connection success
        this.send(ws, {
          type: 'connection:established',
          payload: {
            userId: user.id,
            serverTime: new Date().toISOString(),
          },
        });

        // Broadcast user online
        await this.broadcastUserStatus(user.id, 'online');

        // Update user status in database
        await db.update(
          'UPDATE users SET status = ?, last_seen_at = NOW() WHERE id = ?',
          ['online', user.id]
        );

        // Message handling
        ws.on('message', (data) => this.handleMessage(ws, data));

        // Heartbeat
        ws.on('pong', () => {
          ws.isAlive = true;
        });

        // Disconnect
        ws.on('close', () => this.handleDisconnect(ws));

        ws.on('error', (error) => {
          console.error('WebSocket error:', error);
        });
      } catch (error) {
        console.error('WebSocket connection error:', error);
        ws.close(4001, 'Unauthorized');
      }
    });

    // Heartbeat check every 30 seconds
    this.heartbeatInterval = setInterval(() => {
      this.wss.clients.forEach((ws: WebSocket) => {
        const socket = ws as AuthenticatedSocket;
        if (!socket.isAlive) {
          return socket.terminate();
        }
        socket.isAlive = false;
        socket.ping();
      });
    }, 30000);
  }

  private async handleMessage(ws: AuthenticatedSocket, data: Buffer | ArrayBuffer | Buffer[]) {
    try {
      const message = JSON.parse(data.toString());
      const { type, payload, requestId } = message;

      switch (type) {
        // Chat messages
        case 'message:send':
          await this.messageHandler.handleSend(ws, payload, requestId);
          break;
        case 'message:read':
          await this.messageHandler.handleRead(ws, payload);
          break;
        case 'message:delete':
          await this.messageHandler.handleDelete(ws, payload, requestId);
          break;

        // Typing status
        case 'typing:start':
        case 'typing:stop':
          this.typingHandler.handleTyping(ws, payload, type === 'typing:start');
          break;

        // User status
        case 'user:status:update':
          await this.handleStatusUpdate(ws, payload);
          break;

        // Heartbeat
        case 'ping':
          this.send(ws, { type: 'pong', timestamp: Date.now() });
          break;

        default:
          console.warn('Unknown message type:', type);
      }
    } catch (error) {
      console.error('Message handling error:', error);
    }
  }

  private async handleDisconnect(ws: AuthenticatedSocket) {
    this.clientManager.removeClient(ws.userId, ws);
    this.roomManager.leaveAllRooms(ws);

    // If user has no other connections, broadcast offline
    if (!this.clientManager.isOnline(ws.userId)) {
      await this.broadcastUserStatus(ws.userId, 'offline');

      // Update database
      await db.update(
        'UPDATE users SET status = ?, last_seen_at = NOW() WHERE id = ?',
        ['offline', ws.userId]
      );
    }
  }

  private async handleStatusUpdate(ws: AuthenticatedSocket, payload: { status: string }) {
    await db.update(
      'UPDATE users SET status = ? WHERE id = ?',
      [payload.status, ws.userId]
    );
    await this.broadcastUserStatus(ws.userId, payload.status);
  }

  private async broadcastUserStatus(userId: number, status: string) {
    // Get user's contacts (private chat partners and group members)
    const contacts = await this.clientManager.getUserContacts(userId);

    const message = {
      type: 'user:status',
      payload: {
        userId,
        status,
        lastSeenAt: new Date().toISOString(),
      },
    };

    for (const contactId of contacts) {
      this.clientManager.sendToUser(contactId, message);
    }
  }

  send(ws: WebSocket, message: any) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  // Public methods for sending messages from HTTP routes
  sendToUser(userId: number, message: any) {
    this.clientManager.sendToUser(userId, message);
  }

  sendToConversation(conversationId: number, message: any, excludeUserId?: number) {
    this.roomManager.broadcastToRoom(conversationId, message, excludeUserId);
  }

  getClientManager() {
    return this.clientManager;
  }

  getRoomManager() {
    return this.roomManager;
  }

  close() {
    clearInterval(this.heartbeatInterval);
    this.wss.close();
  }
}
