import { useState, useEffect } from 'react';
import { userApi } from '../../services/user.api';
import { chatApi } from '../../services/chat.api';
import { useChatStore } from '../../store/chatStore';
import type { User } from '../../types';
import Avatar from '../common/Avatar';

interface SearchUsersProps {
  onClose: () => void;
  onSelectUser: (userId: number) => void;
}

export default function SearchUsers({ onClose }: SearchUsersProps) {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const { addConversation, setActiveConversation } = useChatStore();

  useEffect(() => {
    if (query.length < 2) {
      setUsers([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setIsLoading(true);
        const response = await userApi.searchUsers(query);
        setUsers(response.data);
      } catch (error) {
        console.error('Search failed:', error);
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSelectUser = async (user: User) => {
    try {
      setIsCreating(true);
      const conversation = await chatApi.createConversation(user.id);
      addConversation(conversation);
      setActiveConversation(conversation.id);
      onClose();
    } catch (error) {
      console.error('Failed to create conversation:', error);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[80vh] flex flex-col">
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold">New Chat</h2>
            <button
              onClick={onClose}
              className="p-1 text-gray-500 hover:text-gray-700"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search users by name or email..."
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
            autoFocus
          />
        </div>

        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="p-4 text-center text-gray-500">Searching...</div>
          ) : users.length === 0 ? (
            <div className="p-4 text-center text-gray-500">
              {query.length < 2 ? 'Type at least 2 characters to search' : 'No users found'}
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {users.map((user) => (
                <button
                  key={user.id}
                  onClick={() => handleSelectUser(user)}
                  disabled={isCreating}
                  className="w-full p-3 flex items-center space-x-3 hover:bg-gray-50 disabled:opacity-50"
                >
                  <Avatar src={user.avatar} name={user.username} status={user.status} />
                  <div className="flex-1 text-left">
                    <p className="font-medium text-gray-900">{user.username}</p>
                    <p className="text-sm text-gray-500">{user.email}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
