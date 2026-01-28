import api from './api';
import type { User } from '../types';

interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const userApi = {
  async searchUsers(query: string, page = 1, limit = 20): Promise<PaginatedResponse<User>> {
    const response = await api.get('/users', { params: { q: query, page, limit } });
    return response.data;
  },

  async getUser(userId: number): Promise<User> {
    const response = await api.get(`/users/${userId}`);
    return response.data.data.user;
  },

  async updateProfile(data: { nickname?: string; avatar?: string }): Promise<User> {
    const response = await api.put('/users/profile', data);
    return response.data.data.user;
  },

  async updatePassword(oldPassword: string, newPassword: string): Promise<void> {
    await api.put('/users/password', { oldPassword, newPassword });
  },
};
