import { formatDistanceToNow } from 'date-fns';
import { clsx } from 'clsx';
import type { Conversation } from '../../types';
import Avatar from '../common/Avatar';

interface ConversationListProps {
  conversations: Conversation[];
  activeConversationId: number | null;
  onSelect: (id: number) => void;
}

export default function ConversationList({
  conversations,
  activeConversationId,
  onSelect,
}: ConversationListProps) {
  if (conversations.length === 0) {
    return (
      <div className="p-4 text-center text-gray-500">
        <p className="text-sm">No conversations yet</p>
        <p className="text-xs mt-1">Start a new chat to begin messaging</p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-gray-100">
      {conversations.map((conversation) => (
        <ConversationItem
          key={conversation.id}
          conversation={conversation}
          isActive={conversation.id === activeConversationId}
          onClick={() => onSelect(conversation.id)}
        />
      ))}
    </div>
  );
}

interface ConversationItemProps {
  conversation: Conversation;
  isActive: boolean;
  onClick: () => void;
}

function ConversationItem({ conversation, isActive, onClick }: ConversationItemProps) {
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

  const lastMessage = conversation.lastMessage;
  let lastMessageText = '';

  if (lastMessage) {
    if (lastMessage.type === 'text') {
      lastMessageText = lastMessage.content || '';
    } else {
      const typeLabels: Record<string, string> = {
        image: 'Sent an image',
        video: 'Sent a video',
        audio: 'Sent an audio',
        file: 'Sent a file',
      };
      lastMessageText = typeLabels[lastMessage.type] || 'Sent a message';
    }

    if (conversation.type === 'group' && lastMessage.sender) {
      lastMessageText = `${lastMessage.sender.username}: ${lastMessageText}`;
    }
  }

  const timeAgo = lastMessage
    ? formatDistanceToNow(new Date(lastMessage.createdAt), { addSuffix: true })
    : '';

  return (
    <button
      onClick={onClick}
      className={clsx(
        'w-full p-3 flex items-center space-x-3 hover:bg-gray-50 transition-colors text-left',
        isActive && 'bg-primary-50'
      )}
    >
      <Avatar src={avatar} name={name} status={status} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between">
          <p className="font-medium text-gray-900 truncate">{name}</p>
          {timeAgo && (
            <span className="text-xs text-gray-500 flex-shrink-0 ml-2">{timeAgo}</span>
          )}
        </div>
        <p className="text-sm text-gray-500 truncate">{lastMessageText || 'No messages yet'}</p>
      </div>
      {conversation.unreadCount > 0 && (
        <span className="flex-shrink-0 w-5 h-5 bg-primary-500 text-white text-xs rounded-full flex items-center justify-center">
          {conversation.unreadCount > 9 ? '9+' : conversation.unreadCount}
        </span>
      )}
    </button>
  );
}
