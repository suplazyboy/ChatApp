import { useRef, useEffect } from 'react';
import type { Message } from '../../types';
import MessageItem from './MessageItem';

interface MessageListProps {
  messages: Message[];
  currentUserId: number;
  isLoading: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
  typingUserIds?: Set<number>;
  conversationType: 'private' | 'group';
}

export default function MessageList({
  messages,
  currentUserId,
  isLoading,
  hasMore,
  onLoadMore,
  typingUserIds,
  conversationType,
}: MessageListProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prevScrollHeightRef = useRef(0);

  // Handle scroll to load more
  const handleScroll = () => {
    const container = containerRef.current;
    if (!container || isLoading || !hasMore) return;

    if (container.scrollTop < 100) {
      prevScrollHeightRef.current = container.scrollHeight;
      onLoadMore();
    }
  };

  // Maintain scroll position when loading more messages
  useEffect(() => {
    const container = containerRef.current;
    if (container && prevScrollHeightRef.current) {
      const newScrollHeight = container.scrollHeight;
      container.scrollTop = newScrollHeight - prevScrollHeightRef.current;
      prevScrollHeightRef.current = 0;
    }
  }, [messages.length]);

  // Group messages by date
  const groupedMessages = groupMessagesByDate(messages);

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50"
      onScroll={handleScroll}
    >
      {isLoading && hasMore && (
        <div className="text-center py-2">
          <span className="text-sm text-gray-500">Loading...</span>
        </div>
      )}

      {groupedMessages.map(([date, msgs]) => (
        <div key={date}>
          <div className="flex items-center justify-center my-4">
            <span className="px-3 py-1 bg-gray-200 text-gray-600 text-xs rounded-full">
              {date}
            </span>
          </div>
          <div className="space-y-2">
            {msgs.map((message, index) => {
              const prevMessage = index > 0 ? msgs[index - 1] : null;
              const showSender =
                conversationType === 'group' &&
                message.sender.id !== currentUserId &&
                (!prevMessage || prevMessage.sender.id !== message.sender.id);

              return (
                <MessageItem
                  key={message.id}
                  message={message}
                  isOwn={message.sender.id === currentUserId}
                  showSender={showSender}
                />
              );
            })}
          </div>
        </div>
      ))}

      {typingUserIds && typingUserIds.size > 0 && (
        <div className="flex items-center space-x-2 text-gray-500 text-sm">
          <div className="flex space-x-1">
            <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
            <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
            <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
          </div>
          <span>typing...</span>
        </div>
      )}
    </div>
  );
}

function groupMessagesByDate(messages: Message[]): [string, Message[]][] {
  const groups = new Map<string, Message[]>();

  for (const message of messages) {
    const date = new Date(message.createdAt);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    let dateKey: string;
    if (date.toDateString() === today.toDateString()) {
      dateKey = 'Today';
    } else if (date.toDateString() === yesterday.toDateString()) {
      dateKey = 'Yesterday';
    } else {
      dateKey = date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
      });
    }

    if (!groups.has(dateKey)) {
      groups.set(dateKey, []);
    }
    groups.get(dateKey)!.push(message);
  }

  return Array.from(groups.entries());
}
