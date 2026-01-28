import { useState } from 'react';
import { clsx } from 'clsx';
import type { User, Conversation } from '../../types';
import Avatar from '../common/Avatar';
import ConversationList from './ConversationList';
import SearchUsers from './SearchUsers';
import CreateGroupModal from '../group/CreateGroupModal';

interface SidebarProps {
  user: User | null;
  conversations: Conversation[];
  activeConversationId: number | null;
  isConnected: boolean;
  isLoading: boolean;
  onSelectConversation: (id: number) => void;
  onLogout: () => void;
  onRefresh: () => void;
}

export default function Sidebar({
  user,
  conversations,
  activeConversationId,
  isConnected,
  isLoading,
  onSelectConversation,
  onLogout,
  onRefresh,
}: SidebarProps) {
  const [showSearch, setShowSearch] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);

  return (
    <div className="w-80 bg-white border-r border-gray-200 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Avatar
              src={user?.avatar}
              name={user?.username || 'User'}
              status={isConnected ? 'online' : 'offline'}
            />
            <div>
              <p className="font-medium text-gray-900">{user?.username}</p>
              <p className="text-xs text-gray-500">
                {isConnected ? 'Online' : 'Connecting...'}
              </p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md"
            title="Logout"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </div>

      {/* Actions */}
      <div className="p-3 border-b border-gray-200 flex space-x-2">
        <button
          onClick={() => setShowSearch(true)}
          className="flex-1 flex items-center justify-center space-x-2 px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-md text-sm text-gray-700"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <span>New Chat</span>
        </button>
        <button
          onClick={() => setShowCreateGroup(true)}
          className="flex items-center justify-center px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-md text-sm text-gray-700"
          title="Create Group"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        </button>
        <button
          onClick={onRefresh}
          className="flex items-center justify-center px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-md text-sm text-gray-700"
          title="Refresh"
        >
          <svg className={clsx('w-4 h-4', isLoading && 'animate-spin')} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </button>
      </div>

      {/* Conversation List */}
      <div className="flex-1 overflow-y-auto">
        <ConversationList
          conversations={conversations}
          activeConversationId={activeConversationId}
          onSelect={onSelectConversation}
        />
      </div>

      {/* Modals */}
      {showSearch && (
        <SearchUsers
          onClose={() => setShowSearch(false)}
          onSelectUser={(userId) => {
            // Will be handled by SearchUsers component
          }}
        />
      )}

      {showCreateGroup && (
        <CreateGroupModal onClose={() => setShowCreateGroup(false)} />
      )}
    </div>
  );
}
