import api from './api';
import type { Conversation, Message } from '../types';

interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface MessagesResponse {
  messages: Message[];
  pagination: {
    hasMore: boolean;
    oldestId: number | null;
  };
}

export const chatApi = {
  async getConversations(page = 1, limit = 20): Promise<PaginatedResponse<Conversation>> {
    const response = await api.get('/conversations', { params: { page, limit } });
    return response.data;
  },

  async getConversation(id: number): Promise<Conversation> {
    const response = await api.get(`/conversations/${id}`);
    return response.data.data.conversation;
  },

  async createConversation(participantId: number): Promise<Conversation> {
    const response = await api.post('/conversations', { participantId });
    return response.data.data.conversation;
  },

  async getMessages(conversationId: number, before?: number, limit = 50): Promise<MessagesResponse> {
    const params: any = { limit };
    if (before) params.before = before;

    const response = await api.get(`/conversations/${conversationId}/messages`, { params });
    return response.data.data;
  },

  async markAsRead(conversationId: number, messageId: number): Promise<void> {
    await api.put(`/conversations/${conversationId}/read`, { messageId });
  },

  async deleteMessage(messageId: number): Promise<void> {
    await api.delete(`/messages/${messageId}`);
  },
};
