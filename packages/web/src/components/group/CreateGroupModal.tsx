import { useState, useEffect } from 'react';
import { userApi } from '../../services/user.api';
import { groupApi } from '../../services/group.api';
import { useChatStore } from '../../store/chatStore';
import type { User } from '../../types';
import Avatar from '../common/Avatar';

interface CreateGroupModalProps {
  onClose: () => void;
}

export default function CreateGroupModal({ onClose }: CreateGroupModalProps) {
  const [step, setStep] = useState<'info' | 'members'>('info');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const { addConversation, setActiveConversation } = useChatStore();

  useEffect(() => {
    if (searchQuery.length < 2) {
      setUsers([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setIsLoading(true);
        const response = await userApi.searchUsers(searchQuery);
        setUsers(response.data.filter((u) => !selectedUsers.some((s) => s.id === u.id)));
      } catch (error) {
        console.error('Search failed:', error);
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, selectedUsers]);

  const handleAddUser = (user: User) => {
    setSelectedUsers([...selectedUsers, user]);
    setUsers(users.filter((u) => u.id !== user.id));
    setSearchQuery('');
  };

  const handleRemoveUser = (userId: number) => {
    setSelectedUsers(selectedUsers.filter((u) => u.id !== userId));
  };

  const handleCreate = async () => {
    if (!name.trim()) return;

    try {
      setIsCreating(true);
      const { group, conversationId } = await groupApi.createGroup({
        name: name.trim(),
        description: description.trim() || undefined,
        memberIds: selectedUsers.map((u) => u.id),
      });

      // Add conversation to store
      addConversation({
        id: conversationId,
        type: 'group',
        group: {
          id: group.id,
          name: group.name,
          avatar: group.avatar,
          memberCount: group.memberCount,
        },
        unreadCount: 0,
        updatedAt: new Date().toISOString(),
      });

      setActiveConversation(conversationId);
      onClose();
    } catch (error) {
      console.error('Failed to create group:', error);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[80vh] flex flex-col">
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">
              {step === 'info' ? 'Create Group' : 'Add Members'}
            </h2>
            <button onClick={onClose} className="p-1 text-gray-500 hover:text-gray-700">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {step === 'info' ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Group Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter group name"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description (optional)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Enter group description"
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Selected users */}
              {selectedUsers.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedUsers.map((user) => (
                    <div
                      key={user.id}
                      className="flex items-center space-x-1 bg-gray-100 rounded-full px-2 py-1"
                    >
                      <Avatar src={user.avatar} name={user.username} size="sm" />
                      <span className="text-sm">{user.username}</span>
                      <button
                        onClick={() => handleRemoveUser(user.id)}
                        className="text-gray-500 hover:text-gray-700"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Search input */}
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search users to add..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              />

              {/* Search results */}
              {isLoading ? (
                <div className="text-center text-gray-500">Searching...</div>
              ) : users.length > 0 ? (
                <div className="divide-y divide-gray-100 border border-gray-200 rounded-md">
                  {users.map((user) => (
                    <button
                      key={user.id}
                      onClick={() => handleAddUser(user)}
                      className="w-full p-2 flex items-center space-x-2 hover:bg-gray-50"
                    >
                      <Avatar src={user.avatar} name={user.username} size="sm" />
                      <span className="text-sm">{user.username}</span>
                    </button>
                  ))}
                </div>
              ) : searchQuery.length >= 2 ? (
                <div className="text-center text-gray-500 text-sm">No users found</div>
              ) : null}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-gray-200 flex justify-between">
          {step === 'members' && (
            <button
              onClick={() => setStep('info')}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md"
            >
              Back
            </button>
          )}
          <div className="flex-1" />
          {step === 'info' ? (
            <button
              onClick={() => setStep('members')}
              disabled={!name.trim()}
              className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              Next
            </button>
          ) : (
            <button
              onClick={handleCreate}
              disabled={isCreating}
              className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              {isCreating ? 'Creating...' : 'Create Group'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
