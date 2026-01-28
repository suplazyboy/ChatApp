import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { useChatStore } from '../store/chatStore';
import { chatApi } from '../services/chat.api';
import { useWebSocket } from '../hooks/useWebSocket';
import Sidebar from '../components/sidebar/Sidebar';
import ChatWindow from '../components/chat/ChatWindow';
import EmptyState from '../components/common/EmptyState';

export default function ChatPage() {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const { conversations, activeConversationId, setConversations, setActiveConversation } = useChatStore();
  const { isConnected } = useWebSocket();
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadConversations();
  }, []);

  const loadConversations = async () => {
    try {
      setIsLoading(true);
      const response = await chatApi.getConversations();
      setConversations(response.data);
    } catch (error) {
      console.error('Failed to load conversations:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await import('../services/auth.api').then(m => m.authApi.logout());
    } catch {
      // Ignore logout errors
    }
    logout();
  };

  const activeConversation = conversations.find((c) => c.id === activeConversationId);

  return (
    <div className="h-screen flex bg-gray-100">
      {/* Sidebar */}
      <Sidebar
        user={user}
        conversations={conversations}
        activeConversationId={activeConversationId}
        isConnected={isConnected}
        isLoading={isLoading}
        onSelectConversation={setActiveConversation}
        onLogout={handleLogout}
        onRefresh={loadConversations}
      />

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {activeConversation ? (
          <ChatWindow conversation={activeConversation} />
        ) : (
          <EmptyState />
        )}
      </div>
    </div>
  );
}
