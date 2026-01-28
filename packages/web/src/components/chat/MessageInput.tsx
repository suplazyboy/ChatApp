import { useState, useRef, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { clsx } from 'clsx';
import { useFileUpload } from '../../hooks/useFileUpload';

interface MessageInputProps {
  onSend: (type: string, content?: string, fileId?: number) => Promise<void>;
  onTyping: (isTyping: boolean) => void;
}

export default function MessageInput({ onSend, onTyping }: MessageInputProps) {
  const [text, setText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();
  const { uploadFile, uploadProgress, resetUpload } = useFileUpload();

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);

    // Handle typing indicator
    onTyping(true);
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = setTimeout(() => {
      onTyping(false);
    }, 2000);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = async () => {
    if (!text.trim() || isSending) return;

    try {
      setIsSending(true);
      onTyping(false);
      await onSend('text', text.trim());
      setText('');
    } catch (error) {
      console.error('Failed to send message:', error);
    } finally {
      setIsSending(false);
    }
  };

  const handleFileDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;

    const file = acceptedFiles[0];

    try {
      const result = await uploadFile(file);

      // Determine message type based on MIME type
      let messageType = 'file';
      if (result.mimeType.startsWith('image/')) {
        messageType = 'image';
      } else if (result.mimeType.startsWith('video/')) {
        messageType = 'video';
      } else if (result.mimeType.startsWith('audio/')) {
        messageType = 'audio';
      }

      await onSend(messageType, undefined, result.id);
      resetUpload();
    } catch (error) {
      console.error('Failed to upload file:', error);
    }
  }, [uploadFile, onSend, resetUpload]);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop: handleFileDrop,
    noClick: true,
    noKeyboard: true,
  });

  const isUploading = uploadProgress.status === 'uploading' || uploadProgress.status === 'hashing';

  return (
    <div
      {...getRootProps()}
      className={clsx(
        'p-4 border-t border-gray-200 bg-white',
        isDragActive && 'bg-primary-50 border-primary-300'
      )}
    >
      <input {...getInputProps()} />

      {isDragActive && (
        <div className="absolute inset-0 bg-primary-50/90 flex items-center justify-center z-10">
          <p className="text-primary-600 font-medium">Drop file to send</p>
        </div>
      )}

      {isUploading && (
        <div className="mb-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-2 bg-primary-500 transition-all duration-300"
            style={{ width: `${uploadProgress.progress}%` }}
          />
        </div>
      )}

      <div className="flex items-end space-x-2">
        <button
          onClick={open}
          disabled={isUploading}
          className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md disabled:opacity-50"
          title="Attach file"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
          </svg>
        </button>

        <div className="flex-1 relative">
          <textarea
            value={text}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            rows={1}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            style={{ minHeight: '40px', maxHeight: '120px' }}
          />
        </div>

        <button
          onClick={handleSend}
          disabled={!text.trim() || isSending || isUploading}
          className="p-2 bg-primary-500 text-white rounded-lg hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
          </svg>
        </button>
      </div>
    </div>
  );
}
