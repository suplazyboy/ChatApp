import { clsx } from 'clsx';
import { format } from 'date-fns';
import type { Message } from '../../types';
import Avatar from '../common/Avatar';

interface MessageItemProps {
  message: Message;
  isOwn: boolean;
  showSender: boolean;
}

export default function MessageItem({ message, isOwn, showSender }: MessageItemProps) {
  const time = format(new Date(message.createdAt), 'HH:mm');

  return (
    <div
      className={clsx(
        'flex message-enter',
        isOwn ? 'justify-end' : 'justify-start'
      )}
    >
      <div className={clsx('flex max-w-[70%]', isOwn ? 'flex-row-reverse' : 'flex-row')}>
        {!isOwn && showSender && (
          <Avatar
            src={message.sender.avatar}
            name={message.sender.username}
            size="sm"
            className="flex-shrink-0 mx-2"
          />
        )}
        {!isOwn && !showSender && <div className="w-10" />}

        <div>
          {showSender && (
            <p className="text-xs text-gray-500 mb-1 ml-1">{message.sender.username}</p>
          )}
          <div
            className={clsx(
              'rounded-lg px-3 py-2',
              isOwn ? 'bg-primary-500 text-white' : 'bg-white border border-gray-200'
            )}
          >
            <MessageContent message={message} isOwn={isOwn} />
            <div
              className={clsx(
                'text-xs mt-1 flex items-center justify-end space-x-1',
                isOwn ? 'text-primary-100' : 'text-gray-400'
              )}
            >
              <span>{time}</span>
              {isOwn && <MessageStatus status={message.status} />}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MessageContent({ message, isOwn }: { message: Message; isOwn: boolean }) {
  switch (message.type) {
    case 'text':
      return <p className="whitespace-pre-wrap break-words">{message.content}</p>;

    case 'image':
      return (
        <div className="relative">
          <img
            src={message.file?.url}
            alt={message.file?.name}
            className="rounded max-w-sm max-h-64 object-contain cursor-pointer"
            onClick={() => window.open(message.file?.url, '_blank')}
          />
        </div>
      );

    case 'video':
      return (
        <video
          src={message.file?.url}
          controls
          className="rounded max-w-sm max-h-64"
          poster={message.file?.thumbnailUrl || undefined}
        />
      );

    case 'audio':
      return (
        <audio src={message.file?.url} controls className="max-w-xs" />
      );

    case 'file':
      return (
        <a
          href={message.file?.url}
          download={message.file?.name}
          className={clsx(
            'flex items-center space-x-2 p-2 rounded',
            isOwn ? 'bg-primary-600 hover:bg-primary-700' : 'bg-gray-100 hover:bg-gray-200'
          )}
        >
          <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{message.file?.name}</p>
            <p className={clsx('text-xs', isOwn ? 'text-primary-200' : 'text-gray-500')}>
              {formatFileSize(message.file?.size || 0)}
            </p>
          </div>
        </a>
      );

    default:
      return <p className="text-gray-500 italic">Unsupported message type</p>;
  }
}

function MessageStatus({ status }: { status: string }) {
  switch (status) {
    case 'sending':
      return (
        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <circle cx="12" cy="12" r="10" strokeWidth={2} />
        </svg>
      );
    case 'sent':
      return (
        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      );
    case 'delivered':
      return (
        <svg className="w-4 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7M5 13l4 4L19 7" transform="translate(-2, 0)" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" transform="translate(4, 0)" />
        </svg>
      );
    case 'read':
      return (
        <svg className="w-4 h-3 text-blue-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7M5 13l4 4L19 7" transform="translate(-2, 0)" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" transform="translate(4, 0)" />
        </svg>
      );
    default:
      return null;
  }
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}
