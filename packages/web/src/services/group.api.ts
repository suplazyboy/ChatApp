import api from './api';
import type { Group, GroupMember } from '../types';

export const groupApi = {
  async createGroup(data: {
    name: string;
    description?: string;
    memberIds?: number[];
    isPublic?: boolean;
  }): Promise<{ group: Group; conversationId: number }> {
    const response = await api.post('/groups', data);
    return response.data.data;
  },

  async getGroup(groupId: number): Promise<Group> {
    const response = await api.get(`/groups/${groupId}`);
    return response.data.data.group;
  },

  async updateGroup(groupId: number, data: { name?: string; description?: string; avatar?: string }): Promise<Group> {
    const response = await api.put(`/groups/${groupId}`, data);
    return response.data.data.group;
  },

  async deleteGroup(groupId: number): Promise<void> {
    await api.delete(`/groups/${groupId}`);
  },

  async getMembers(groupId: number): Promise<GroupMember[]> {
    const response = await api.get(`/groups/${groupId}/members`);
    return response.data.data.members;
  },

  async addMember(groupId: number, userId: number): Promise<void> {
    await api.post(`/groups/${groupId}/members`, { userId });
  },

  async removeMember(groupId: number, userId: number): Promise<void> {
    await api.delete(`/groups/${groupId}/members/${userId}`);
  },

  async updateMemberRole(groupId: number, userId: number, role: string): Promise<void> {
    await api.put(`/groups/${groupId}/members/${userId}/role`, { role });
  },

  async leaveGroup(groupId: number): Promise<void> {
    await api.post(`/groups/${groupId}/leave`);
  },

  async joinByInviteCode(inviteCode: string): Promise<{ group: Group; conversationId: number }> {
    const response = await api.post(`/groups/join/${inviteCode}`);
    return response.data.data;
  },
};
