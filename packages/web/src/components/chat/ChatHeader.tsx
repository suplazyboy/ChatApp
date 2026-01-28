import type { Conversation } from '../../types';
import Avatar from '../common/Avatar';

interface ChatHeaderProps {
  conversation: Conversation;
}

export default function ChatHeader({ conversation }: ChatHeaderProps) {
  const name =
    conversation.type === 'private'
      ? conversation.participant?.username || 'Unknown'
      : conversation.group?.name || 'Unknown Group';

  const avatar =
    conversation.type === 'private'
      ? conversation.participant?.avatar
      : conversation.group?.avatar;

  const status =
    conversation.type === 'private'
      ? (conversation.participant?.status as any)
      : undefined;

  const subtitle =
    conversation.type === 'private'
      ? status === 'online'
        ? 'Online'
        : 'Offline'
      : `${conversation.group?.memberCount || 0} members`;

  return (
    <div className="h-16 px-4 border-b border-gray-200 flex items-center justify-between bg-white">
      <div className="flex items-center space-x-3">
        <Avatar src={avatar} name={name} status={status} />
        <div>
          <h2 className="font-medium text-gray-900">{name}</h2>
          <p className="text-sm text-gray-500">{subtitle}</p>
        </div>
      </div>

      <div className="flex items-center space-x-2">
        <button className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </button>
        <button className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
          </svg>
        </button>
      </div>
    </div>
  );
}
