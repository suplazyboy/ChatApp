import { useEffect, useRef, useCallback, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { useChatStore } from '../store/chatStore';
import type { Message } from '../types';

type MessageHandler = (data: any) => void;

interface UseWebSocketReturn {
  isConnected: boolean;
  send: (type: string, payload: any) => void;
  request: <T = any>(type: string, payload: any, timeout?: number) => Promise<T>;
  subscribe: (type: string, handler: MessageHandler) => () => void;
  sendMessage: (conversationId: number, type: string, content?: string, fileId?: number) => Promise<{ messageId: number; createdAt: string }>;
  markAsRead: (conversationId: number, messageId: number) => void;
  sendTyping: (conversationId: number, isTyping: boolean) => void;
}

export function useWebSocket(): UseWebSocketReturn {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const handlersRef = useRef<Map<string, Set<MessageHandler>>>(new Map());
  const pendingRequestsRef = useRef<Map<string, { resolve: Function; reject: Function }>>(new Map());
  const [isConnected, setIsConnected] = useState(false);

  const token = useAuthStore((state) => state.accessToken);
  const addMessage = useChatStore((state) => state.addMessage);
  const updateMessage = useChatStore((state) => state.updateMessage);
  const removeMessage = useChatStore((state) => state.removeMessage);
  const setUserTyping = useChatStore((state) => state.setUserTyping);

  const connect = useCallback(() => {
    if (!token || wsRef.current?.readyState === WebSocket.OPEN) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws?token=${token}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('WebSocket connected');
      setIsConnected(true);
      reconnectAttemptsRef.current = 0;
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        handleMessage(message);
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    };

    ws.onclose = (event) => {
      console.log('WebSocket closed:', event.code, event.reason);
      setIsConnected(false);

      // Reconnect if not intentional close
      if (event.code !== 1000 && reconnectAttemptsRef.current < 5) {
        reconnectAttemptsRef.current++;
        setTimeout(connect, 3000);
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
  }, [token]);

  const handleMessage = useCallback((message: { type: string; payload: any }) => {
    const { type, payload } = message;

    // Handle request responses
    if (type === 'ack' && payload.requestId) {
      const pending = pendingRequestsRef.current.get(payload.requestId);
      if (pending) {
        if (payload.success) {
          pending.resolve(payload.data);
        } else {
          pending.reject(new Error(payload.error));
        }
        pendingRequestsRef.current.delete(payload.requestId);
      }
      return;
    }

    // Built-in message handling
    switch (type) {
      case 'message:new':
        addMessage(payload as Message);
        break;

      case 'message:read:receipt':
        updateMessage(payload.messageId, { status: 'read' });
        break;

      case 'message:deleted':
        removeMessage(payload.conversationId, payload.messageId);
        break;

      case 'typing:status':
        setUserTyping(payload.conversationId, payload.user.id, payload.isTyping);
        break;

      case 'user:status':
        // Handle user status updates
        break;
    }

    // Call custom handlers
    const handlers = handlersRef.current.get(type);
    if (handlers) {
      handlers.forEach((handler) => handler(payload));
    }
  }, [addMessage, updateMessage, removeMessage, setUserTyping]);

  const send = useCallback((type: string, payload: any): void => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) {
      console.warn('WebSocket is not connected');
      return;
    }
    wsRef.current.send(JSON.stringify({ type, payload }));
  }, []);

  const request = useCallback(<T = any>(type: string, payload: any, timeout = 10000): Promise<T> => {
    return new Promise((resolve, reject) => {
      if (wsRef.current?.readyState !== WebSocket.OPEN) {
        reject(new Error('WebSocket is not connected'));
        return;
      }

      const requestId = crypto.randomUUID();

      const timer = setTimeout(() => {
        pendingRequestsRef.current.delete(requestId);
        reject(new Error('Request timeout'));
      }, timeout);

      pendingRequestsRef.current.set(requestId, {
        resolve: (data: T) => {
          clearTimeout(timer);
          resolve(data);
        },
        reject: (error: Error) => {
          clearTimeout(timer);
          reject(error);
        },
      });

      wsRef.current.send(JSON.stringify({ type, payload, requestId }));
    });
  }, []);

  const subscribe = useCallback((type: string, handler: MessageHandler) => {
    if (!handlersRef.current.has(type)) {
      handlersRef.current.set(type, new Set());
    }
    handlersRef.current.get(type)!.add(handler);

    return () => {
      handlersRef.current.get(type)?.delete(handler);
    };
  }, []);

  const sendMessage = useCallback(
    async (conversationId: number, type: string, content?: string, fileId?: number) => {
      return request<{ messageId: number; createdAt: string }>('message:send', {
        conversationId,
        type,
        content,
        fileId,
      });
    },
    [request]
  );

  const markAsRead = useCallback(
    (conversationId: number, messageId: number) => {
      send('message:read', { conversationId, messageId });
    },
    [send]
  );

  const sendTyping = useCallback(
    (conversationId: number, isTyping: boolean) => {
      send(isTyping ? 'typing:start' : 'typing:stop', { conversationId });
    },
    [send]
  );

  useEffect(() => {
    connect();

    return () => {
      if (wsRef.current) {
        wsRef.current.close(1000, 'Component unmounted');
      }
    };
  }, [connect]);

  return {
    isConnected,
    send,
    request,
    subscribe,
    sendMessage,
    markAsRead,
    sendTyping,
  };
}
