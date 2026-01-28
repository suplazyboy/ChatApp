import { db } from '../config/database.js';
import { AppError } from '../utils/errors.js';
import { conversationService } from './conversation.service.js';
import type { Message, MessageType } from '../types/index.js';

export interface MessageWithSender {
  id: number;
  conversationId: number;
  sender: {
    id: number;
    username: string;
    avatar: string | null;
  };
  type: MessageType;
  content: string | null;
  file?: {
    id: number;
    name: string;
    url: string;
    thumbnailUrl: string | null;
    size: number;
    mimeType: string;
    width: number | null;
    height: number | null;
    duration: number | null;
  };
  replyTo?: {
    id: number;
    content: string | null;
    sender: {
      id: number;
      username: string;
    };
  };
  status: string;
  createdAt: Date;
}

export interface SendMessageInput {
  conversationId: number;
  senderId: number;
  type: MessageType;
  content?: string;
  fileId?: number;
  replyToId?: number;
}

export class MessageService {
  async getMessages(
    conversationId: number,
    userId: number,
    before?: number,
    limit: number = 50
  ): Promise<{ messages: MessageWithSender[]; hasMore: boolean }> {
    // Verify access
    const hasAccess = await conversationService.verifyAccess(conversationId, userId);
    if (!hasAccess) {
      throw new AppError('Access denied', 'FORBIDDEN', 403);
    }

    let query = `
      SELECT
        m.id, m.conversation_id, m.type, m.content, m.status, m.created_at, m.is_deleted,
        u.id as sender_id, u.username as sender_username, u.avatar as sender_avatar,
        f.id as file_id, f.original_name as file_name, f.path as file_url,
        f.thumbnail_path as file_thumbnail, f.size as file_size,
        f.mime_type as file_mime_type, f.width as file_width, f.height as file_height,
        f.duration as file_duration,
        rm.id as reply_id, rm.content as reply_content,
        ru.id as reply_sender_id, ru.username as reply_sender_username
      FROM messages m
      JOIN users u ON m.sender_id = u.id
      LEFT JOIN files f ON m.file_id = f.id
      LEFT JOIN messages rm ON m.reply_to_id = rm.id
      LEFT JOIN users ru ON rm.sender_id = ru.id
      WHERE m.conversation_id = ? AND m.is_deleted = FALSE
    `;

    const params: any[] = [conversationId];

    if (before) {
      query += ' AND m.id < ?';
      params.push(before);
    }

    query += ' ORDER BY m.created_at DESC LIMIT ?';
    params.push(limit + 1);

    const rows = await db.query<any>(query, params);

    const hasMore = rows.length > limit;
    const messages = rows.slice(0, limit).map(this.mapMessageRow);

    return { messages, hasMore };
  }

  async sendMessage(input: SendMessageInput): Promise<MessageWithSender> {
    const { conversationId, senderId, type, content, fileId, replyToId } = input;

    // Verify access
    const hasAccess = await conversationService.verifyAccess(conversationId, senderId);
    if (!hasAccess) {
      throw new AppError('Access denied', 'FORBIDDEN', 403);
    }

    // Insert message
    const result = await db.insert(
      `INSERT INTO messages (conversation_id, sender_id, type, content, file_id, reply_to_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [conversationId, senderId, type, content || null, fileId || null, replyToId || null]
    );

    // Update conversation's last message
    await db.update(
      'UPDATE conversations SET last_message_id = ?, updated_at = NOW() WHERE id = ?',
      [result.insertId, conversationId]
    );

    return this.getMessageById(result.insertId);
  }

  async getMessageById(messageId: number): Promise<MessageWithSender> {
    const rows = await db.query<any>(
      `SELECT
        m.id, m.conversation_id, m.type, m.content, m.status, m.created_at,
        u.id as sender_id, u.username as sender_username, u.avatar as sender_avatar,
        f.id as file_id, f.original_name as file_name, f.path as file_url,
        f.thumbnail_path as file_thumbnail, f.size as file_size,
        f.mime_type as file_mime_type, f.width as file_width, f.height as file_height,
        f.duration as file_duration,
        rm.id as reply_id, rm.content as reply_content,
        ru.id as reply_sender_id, ru.username as reply_sender_username
      FROM messages m
      JOIN users u ON m.sender_id = u.id
      LEFT JOIN files f ON m.file_id = f.id
      LEFT JOIN messages rm ON m.reply_to_id = rm.id
      LEFT JOIN users ru ON rm.sender_id = ru.id
      WHERE m.id = ?`,
      [messageId]
    );

    if (rows.length === 0) {
      throw new AppError('Message not found', 'MESSAGE_NOT_FOUND', 404);
    }

    return this.mapMessageRow(rows[0]);
  }

  async deleteMessage(messageId: number, userId: number): Promise<void> {
    const message = await db.queryOne<Message>(
      'SELECT * FROM messages WHERE id = ?',
      [messageId]
    );

    if (!message) {
      throw new AppError('Message not found', 'MESSAGE_NOT_FOUND', 404);
    }

    if (message.sender_id !== userId) {
      throw new AppError('Cannot delete others messages', 'FORBIDDEN', 403);
    }

    await db.update(
      'UPDATE messages SET is_deleted = TRUE WHERE id = ?',
      [messageId]
    );
  }

  async markAsRead(conversationId: number, userId: number, messageId: number): Promise<void> {
    // Verify access
    const hasAccess = await conversationService.verifyAccess(conversationId, userId);
    if (!hasAccess) {
      throw new AppError('Access denied', 'FORBIDDEN', 403);
    }

    // Insert read status (ignore if already exists)
    await db.query(
      `INSERT IGNORE INTO message_read_status (message_id, user_id)
       SELECT id, ? FROM messages
       WHERE conversation_id = ? AND id <= ? AND sender_id != ?`,
      [userId, conversationId, messageId, userId]
    );
  }

  private mapMessageRow(row: any): MessageWithSender {
    const message: MessageWithSender = {
      id: row.id,
      conversationId: row.conversation_id,
      sender: {
        id: row.sender_id,
        username: row.sender_username,
        avatar: row.sender_avatar,
      },
      type: row.type,
      content: row.content,
      status: row.status,
      createdAt: row.created_at,
    };

    if (row.file_id) {
      message.file = {
        id: row.file_id,
        name: row.file_name,
        url: `/uploads/${row.file_url}`,
        thumbnailUrl: row.file_thumbnail ? `/uploads/${row.file_thumbnail}` : null,
        size: row.file_size,
        mimeType: row.file_mime_type,
        width: row.file_width,
        height: row.file_height,
        duration: row.file_duration,
      };
    }

    if (row.reply_id) {
      message.replyTo = {
        id: row.reply_id,
        content: row.reply_content,
        sender: {
          id: row.reply_sender_id,
          username: row.reply_sender_username,
        },
      };
    }

    return message;
  }
}

export const messageService = new MessageService();
