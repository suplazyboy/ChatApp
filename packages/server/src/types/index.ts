import { Request } from 'express';

// User types
export interface User {
  id: number;
  username: string;
  email: string;
  password_hash?: string;
  avatar: string | null;
  nickname: string | null;
  status: 'online' | 'offline' | 'away' | 'busy';
  last_seen_at: Date;
  created_at: Date;
  updated_at: Date;
}

export interface UserPayload {
  id: number;
  username: string;
  email: string;
}

// Extend Express Request
export interface AuthenticatedRequest extends Request {
  user?: UserPayload;
}

// Conversation types
export interface Conversation {
  id: number;
  type: 'private' | 'group';
  participant1_id: number | null;
  participant2_id: number | null;
  group_id: number | null;
  last_message_id: number | null;
  created_at: Date;
  updated_at: Date;
}

// Message types
export type MessageType = 'text' | 'image' | 'video' | 'audio' | 'file';
export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read';

export interface Message {
  id: number;
  conversation_id: number;
  sender_id: number;
  type: MessageType;
  content: string | null;
  file_id: number | null;
  reply_to_id: number | null;
  status: MessageStatus;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

// Group types
export type GroupRole = 'owner' | 'admin' | 'member';

export interface Group {
  id: number;
  name: string;
  description: string | null;
  avatar: string | null;
  owner_id: number;
  max_members: number;
  is_public: boolean;
  invite_code: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface GroupMember {
  id: number;
  group_id: number;
  user_id: number;
  role: GroupRole;
  nickname: string | null;
  muted_until: Date | null;
  joined_at: Date;
}

// File types
export type FileUploadStatus = 'pending' | 'uploading' | 'completed' | 'failed';

export interface FileRecord {
  id: number;
  uploader_id: number;
  original_name: string;
  stored_name: string;
  mime_type: string;
  size: number;
  path: string;
  thumbnail_path: string | null;
  duration: number | null;
  width: number | null;
  height: number | null;
  hash: string | null;
  upload_status: FileUploadStatus;
  total_chunks: number;
  uploaded_chunks: number;
  created_at: Date;
  completed_at: Date | null;
}

export interface FileChunk {
  id: number;
  file_id: number;
  chunk_index: number;
  chunk_hash: string;
  size: number;
  temp_path: string;
  uploaded: boolean;
  created_at: Date;
}

// API Response types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  message?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// WebSocket types
export interface WebSocketMessage {
  type: string;
  payload: any;
  requestId?: string;
  timestamp?: number;
}
