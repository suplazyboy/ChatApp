import { create } from 'zustand';
import type { Conversation, Message } from '../types';

interface ChatState {
  conversations: Conversation[];
  activeConversationId: number | null;
  messages: Map<number, Message[]>;
  typingUsers: Map<number, Set<number>>; // conversationId -> Set of userIds

  setConversations: (conversations: Conversation[]) => void;
  addConversation: (conversation: Conversation) => void;
  updateConversation: (id: number, data: Partial<Conversation>) => void;
  setActiveConversation: (id: number | null) => void;

  setMessages: (conversationId: number, messages: Message[]) => void;
  addMessage: (message: Message) => void;
  prependMessages: (conversationId: number, messages: Message[]) => void;
  updateMessage: (messageId: number, data: Partial<Message>) => void;
  removeMessage: (conversationId: number, messageId: number) => void;

  setUserTyping: (conversationId: number, userId: number, isTyping: boolean) => void;
  clearTypingUsers: (conversationId: number) => void;

  getActiveConversation: () => Conversation | undefined;
  getConversationMessages: (conversationId: number) => Message[];
}

export const useChatStore = create<ChatState>((set, get) => ({
  conversations: [],
  activeConversationId: null,
  messages: new Map(),
  typingUsers: new Map(),

  setConversations: (conversations) => set({ conversations }),

  addConversation: (conversation) =>
    set((state) => ({
      conversations: [conversation, ...state.conversations.filter((c) => c.id !== conversation.id)],
    })),

  updateConversation: (id, data) =>
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === id ? { ...c, ...data } : c
      ),
    })),

  setActiveConversation: (id) => set({ activeConversationId: id }),

  setMessages: (conversationId, messages) =>
    set((state) => {
      const newMessages = new Map(state.messages);
      newMessages.set(conversationId, messages);
      return { messages: newMessages };
    }),

  addMessage: (message) =>
    set((state) => {
      const newMessages = new Map(state.messages);
      const existing = newMessages.get(message.conversationId) || [];

      // Check if message already exists
      if (existing.some((m) => m.id === message.id)) {
        return state;
      }

      newMessages.set(message.conversationId, [...existing, message]);

      // Update conversation's last message
      const conversations = state.conversations.map((c) => {
        if (c.id === message.conversationId) {
          return {
            ...c,
            lastMessage: {
              id: message.id,
              content: message.content,
              type: message.type,
              createdAt: message.createdAt,
              sender: message.sender,
            },
            updatedAt: message.createdAt,
          };
        }
        return c;
      });

      // Move conversation to top
      conversations.sort((a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );

      return { messages: newMessages, conversations };
    }),

  prependMessages: (conversationId, messages) =>
    set((state) => {
      const newMessages = new Map(state.messages);
      const existing = newMessages.get(conversationId) || [];
      newMessages.set(conversationId, [...messages, ...existing]);
      return { messages: newMessages };
    }),

  updateMessage: (messageId, data) =>
    set((state) => {
      const newMessages = new Map(state.messages);
      for (const [convId, msgs] of newMessages) {
        const idx = msgs.findIndex((m) => m.id === messageId);
        if (idx !== -1) {
          const updated = [...msgs];
          updated[idx] = { ...updated[idx], ...data };
          newMessages.set(convId, updated);
          break;
        }
      }
      return { messages: newMessages };
    }),

  removeMessage: (conversationId, messageId) =>
    set((state) => {
      const newMessages = new Map(state.messages);
      const existing = newMessages.get(conversationId) || [];
      newMessages.set(
        conversationId,
        existing.filter((m) => m.id !== messageId)
      );
      return { messages: newMessages };
    }),

  setUserTyping: (conversationId, userId, isTyping) =>
    set((state) => {
      const newTyping = new Map(state.typingUsers);
      const users = new Set(newTyping.get(conversationId) || []);

      if (isTyping) {
        users.add(userId);
      } else {
        users.delete(userId);
      }

      if (users.size === 0) {
        newTyping.delete(conversationId);
      } else {
        newTyping.set(conversationId, users);
      }

      return { typingUsers: newTyping };
    }),

  clearTypingUsers: (conversationId) =>
    set((state) => {
      const newTyping = new Map(state.typingUsers);
      newTyping.delete(conversationId);
      return { typingUsers: newTyping };
    }),

  getActiveConversation: () => {
    const state = get();
    return state.conversations.find((c) => c.id === state.activeConversationId);
  },

  getConversationMessages: (conversationId) => {
    return get().messages.get(conversationId) || [];
  },
}));
