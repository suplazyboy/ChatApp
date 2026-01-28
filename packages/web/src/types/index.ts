export interface User {
  id: number;
  username: string;
  email: string;
  avatar: string | null;
  nickname: string | null;
  status: 'online' | 'offline' | 'away' | 'busy';
  lastSeenAt?: string;
}

export interface Conversation {
  id: number;
  type: 'private' | 'group';
  participant?: {
    id: number;
    username: string;
    avatar: string | null;
    status: string;
  };
  group?: {
    id: number;
    name: string;
    avatar: string | null;
    memberCount: number;
  };
  lastMessage?: {
    id: number;
    content: string | null;
    type: string;
    createdAt: string;
    sender?: {
      id: number;
      username: string;
    };
  };
  unreadCount: number;
  updatedAt: string;
}

export type MessageType = 'text' | 'image' | 'video' | 'audio' | 'file';

export interface Message {
  id: number;
  conversationId: number;
  sender: {
    id: number;
    username: string;
    avatar: string | null;
  };
  type: MessageType;
  content: string | null;
  file?: {
    id: number;
    name: string;
    url: string;
    thumbnailUrl: string | null;
    size: number;
    mimeType: string;
    width: number | null;
    height: number | null;
    duration: number | null;
  };
  replyTo?: {
    id: number;
    content: string | null;
    sender: {
      id: number;
      username: string;
    };
  };
  status: string;
  createdAt: string;
}

export interface Group {
  id: number;
  name: string;
  description: string | null;
  avatar: string | null;
  ownerId: number;
  inviteCode: string | null;
  memberCount: number;
}

export interface GroupMember {
  id: number;
  userId: number;
  username: string;
  avatar: string | null;
  role: 'owner' | 'admin' | 'member';
  nickname: string | null;
  joinedAt: string;
}
