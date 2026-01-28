import { useEffect, useRef, useState } from 'react';
import type { Conversation, Message } from '../../types';
import { useChatStore } from '../../store/chatStore';
import { useAuthStore } from '../../store/authStore';
import { chatApi } from '../../services/chat.api';
import { useWebSocket } from '../../hooks/useWebSocket';
import ChatHeader from './ChatHeader';
import MessageList from './MessageList';
import MessageInput from './MessageInput';

interface ChatWindowProps {
  conversation: Conversation;
}

export default function ChatWindow({ conversation }: ChatWindowProps) {
  const user = useAuthStore((state) => state.user);
  const { messages: allMessages, setMessages, prependMessages, typingUsers } = useChatStore();
  const { sendMessage, markAsRead, sendTyping } = useWebSocket();

  const messages = allMessages.get(conversation.id) || [];
  const [isLoading, setIsLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const loadedRef = useRef<Set<number>>(new Set());

  // Get typing users for this conversation
  const typingUserIds = typingUsers.get(conversation.id);

  useEffect(() => {
    // Load messages if not already loaded
    if (!loadedRef.current.has(conversation.id)) {
      loadMessages();
      loadedRef.current.add(conversation.id);
    }
  }, [conversation.id]);

  useEffect(() => {
    // Scroll to bottom on new messages
    scrollToBottom();
  }, [messages.length]);

  useEffect(() => {
    // Mark last message as read
    if (messages.length > 0) {
      const lastMessage = messages[messages.length - 1];
      if (lastMessage.sender.id !== user?.id) {
        markAsRead(conversation.id, lastMessage.id);
      }
    }
  }, [messages.length, conversation.id, user?.id, markAsRead]);

  const loadMessages = async () => {
    try {
      setIsLoading(true);
      const response = await chatApi.getMessages(conversation.id);
      setMessages(conversation.id, response.messages.reverse());
      setHasMore(response.pagination.hasMore);
    } catch (error) {
      console.error('Failed to load messages:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadMoreMessages = async () => {
    if (isLoading || !hasMore || messages.length === 0) return;

    try {
      setIsLoading(true);
      const oldestId = messages[0].id;
      const response = await chatApi.getMessages(conversation.id, oldestId);
      prependMessages(conversation.id, response.messages.reverse());
      setHasMore(response.pagination.hasMore);
    } catch (error) {
      console.error('Failed to load more messages:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendMessage = async (type: string, content?: string, fileId?: number) => {
    try {
      await sendMessage(conversation.id, type, content, fileId);
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };

  const handleTyping = (isTyping: boolean) => {
    sendTyping(conversation.id, isTyping);
  };

  return (
    <div className="flex-1 flex flex-col bg-white">
      <ChatHeader conversation={conversation} />

      <MessageList
        messages={messages}
        currentUserId={user?.id || 0}
        isLoading={isLoading}
        hasMore={hasMore}
        onLoadMore={loadMoreMessages}
        typingUserIds={typingUserIds}
        conversationType={conversation.type}
      />

      <div ref={messagesEndRef} />

      <MessageInput
        onSend={handleSendMessage}
        onTyping={handleTyping}
      />
    </div>
  );
}
