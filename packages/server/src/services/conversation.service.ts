import { db } from '../config/database.js';
import { AppError } from '../utils/errors.js';
import type { Conversation } from '../types/index.js';

export interface ConversationWithDetails {
  id: number;
  type: 'private' | 'group';
  participant?: {
    id: number;
    username: string;
    avatar: string | null;
    status: string;
  };
  group?: {
    id: number;
    name: string;
    avatar: string | null;
    memberCount: number;
  };
  lastMessage?: {
    id: number;
    content: string | null;
    type: string;
    createdAt: Date;
    sender?: {
      id: number;
      username: string;
    };
  };
  unreadCount: number;
  updatedAt: Date;
}

export class ConversationService {
  async getConversations(
    userId: number,
    page: number = 1,
    limit: number = 20
  ): Promise<{ conversations: ConversationWithDetails[]; total: number }> {
    const offset = (page - 1) * limit;

    // Get conversations with details
    const conversations = await db.query<any>(
      `SELECT
        c.id, c.type, c.updated_at,
        -- Private chat participant
        CASE WHEN c.type = 'private' THEN
          IF(c.participant1_id = ?, c.participant2_id, c.participant1_id)
        END as participant_id,
        -- Group info
        c.group_id,
        g.name as group_name,
        g.avatar as group_avatar,
        -- Last message
        m.id as last_message_id,
        m.content as last_message_content,
        m.type as last_message_type,
        m.created_at as last_message_created_at,
        m.sender_id as last_message_sender_id,
        sender.username as last_message_sender_name
      FROM conversations c
      LEFT JOIN \`groups\` g ON c.group_id = g.id
      LEFT JOIN messages m ON c.last_message_id = m.id
      LEFT JOIN users sender ON m.sender_id = sender.id
      LEFT JOIN group_members gm ON c.group_id = gm.group_id AND gm.user_id = ?
      WHERE (c.type = 'private' AND (c.participant1_id = ? OR c.participant2_id = ?))
         OR (c.type = 'group' AND gm.user_id IS NOT NULL)
      ORDER BY c.updated_at DESC
      LIMIT ? OFFSET ?`,
      [userId, userId, userId, userId, limit, offset]
    );

    // Get participant details for private chats
    const result: ConversationWithDetails[] = [];
    for (const conv of conversations) {
      const item: ConversationWithDetails = {
        id: conv.id,
        type: conv.type,
        unreadCount: 0, // TODO: Calculate unread count
        updatedAt: conv.updated_at,
      };

      if (conv.type === 'private' && conv.participant_id) {
        const participant = await db.queryOne<any>(
          'SELECT id, username, avatar, status FROM users WHERE id = ?',
          [conv.participant_id]
        );
        if (participant) {
          item.participant = participant;
        }
      }

      if (conv.type === 'group' && conv.group_id) {
        const memberCount = await db.queryOne<{ count: number }>(
          'SELECT COUNT(*) as count FROM group_members WHERE group_id = ?',
          [conv.group_id]
        );
        item.group = {
          id: conv.group_id,
          name: conv.group_name,
          avatar: conv.group_avatar,
          memberCount: memberCount?.count || 0,
        };
      }

      if (conv.last_message_id) {
        item.lastMessage = {
          id: conv.last_message_id,
          content: conv.last_message_content,
          type: conv.last_message_type,
          createdAt: conv.last_message_created_at,
          sender: conv.last_message_sender_id ? {
            id: conv.last_message_sender_id,
            username: conv.last_message_sender_name,
          } : undefined,
        };
      }

      result.push(item);
    }

    // Get total count
    const countResult = await db.queryOne<{ count: number }>(
      `SELECT COUNT(*) as count
       FROM conversations c
       LEFT JOIN group_members gm ON c.group_id = gm.group_id AND gm.user_id = ?
       WHERE (c.type = 'private' AND (c.participant1_id = ? OR c.participant2_id = ?))
          OR (c.type = 'group' AND gm.user_id IS NOT NULL)`,
      [userId, userId, userId]
    );

    return {
      conversations: result,
      total: countResult?.count || 0,
    };
  }

  async getConversationById(conversationId: number, userId: number): Promise<ConversationWithDetails> {
    const conv = await db.queryOne<Conversation>(
      'SELECT * FROM conversations WHERE id = ?',
      [conversationId]
    );

    if (!conv) {
      throw new AppError('Conversation not found', 'CONVERSATION_NOT_FOUND', 404);
    }

    // Verify user has access
    const hasAccess = await this.verifyAccess(conversationId, userId);
    if (!hasAccess) {
      throw new AppError('Access denied', 'FORBIDDEN', 403);
    }

    // Build response
    const result: ConversationWithDetails = {
      id: conv.id,
      type: conv.type,
      unreadCount: 0,
      updatedAt: conv.updated_at,
    };

    if (conv.type === 'private') {
      const participantId = conv.participant1_id === userId
        ? conv.participant2_id
        : conv.participant1_id;

      if (participantId) {
        const participant = await db.queryOne<any>(
          'SELECT id, username, avatar, status FROM users WHERE id = ?',
          [participantId]
        );
        if (participant) {
          result.participant = participant;
        }
      }
    }

    if (conv.type === 'group' && conv.group_id) {
      const group = await db.queryOne<any>(
        'SELECT id, name, avatar FROM `groups` WHERE id = ?',
        [conv.group_id]
      );
      const memberCount = await db.queryOne<{ count: number }>(
        'SELECT COUNT(*) as count FROM group_members WHERE group_id = ?',
        [conv.group_id]
      );
      if (group) {
        result.group = {
          ...group,
          memberCount: memberCount?.count || 0,
        };
      }
    }

    return result;
  }

  async createPrivateConversation(userId: number, participantId: number): Promise<ConversationWithDetails> {
    // Check if conversation already exists
    const existing = await db.queryOne<Conversation>(
      `SELECT * FROM conversations
       WHERE type = 'private'
       AND ((participant1_id = ? AND participant2_id = ?) OR (participant1_id = ? AND participant2_id = ?))`,
      [userId, participantId, participantId, userId]
    );

    if (existing) {
      return this.getConversationById(existing.id, userId);
    }

    // Check if participant exists
    const participant = await db.queryOne<any>(
      'SELECT id, username, avatar, status FROM users WHERE id = ?',
      [participantId]
    );

    if (!participant) {
      throw new AppError('User not found', 'USER_NOT_FOUND', 404);
    }

    // Create conversation
    const result = await db.insert(
      `INSERT INTO conversations (type, participant1_id, participant2_id)
       VALUES ('private', ?, ?)`,
      [userId, participantId]
    );

    return {
      id: result.insertId,
      type: 'private',
      participant,
      unreadCount: 0,
      updatedAt: new Date(),
    };
  }

  async verifyAccess(conversationId: number, userId: number): Promise<boolean> {
    const result = await db.queryOne<{ id: number }>(
      `SELECT c.id FROM conversations c
       LEFT JOIN group_members gm ON c.group_id = gm.group_id
       WHERE c.id = ? AND (
         (c.type = 'private' AND (c.participant1_id = ? OR c.participant2_id = ?))
         OR (c.type = 'group' AND gm.user_id = ?)
       )`,
      [conversationId, userId, userId, userId]
    );

    return result !== null;
  }

  async getConversationMembers(conversationId: number): Promise<number[]> {
    const conv = await db.queryOne<Conversation>(
      'SELECT * FROM conversations WHERE id = ?',
      [conversationId]
    );

    if (!conv) return [];

    if (conv.type === 'private') {
      return [conv.participant1_id, conv.participant2_id].filter((id): id is number => id !== null);
    }

    const members = await db.query<{ user_id: number }>(
      'SELECT user_id FROM group_members WHERE group_id = ?',
      [conv.group_id]
    );

    return members.map(m => m.user_id);
  }
}

export const conversationService = new ConversationService();
