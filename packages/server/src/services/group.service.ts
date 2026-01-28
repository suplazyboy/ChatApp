import { db } from '../config/database.js';
import { AppError } from '../utils/errors.js';
import { v4 as uuidv4 } from 'uuid';
import type { Group, GroupMember, GroupRole } from '../types/index.js';

export interface GroupWithMembers extends Group {
  memberCount: number;
  members?: GroupMemberDetails[];
}

export interface GroupMemberDetails {
  id: number;
  userId: number;
  username: string;
  avatar: string | null;
  role: GroupRole;
  nickname: string | null;
  joinedAt: Date;
}

export interface CreateGroupInput {
  name: string;
  description?: string;
  memberIds?: number[];
  isPublic?: boolean;
}

export class GroupService {
  async createGroup(ownerId: number, input: CreateGroupInput): Promise<{ group: GroupWithMembers; conversationId: number }> {
    const { name, description, memberIds = [], isPublic = false } = input;

    // Generate invite code
    const inviteCode = uuidv4().substring(0, 8).toUpperCase();

    return db.transaction(async (connection) => {
      // Create group
      const [groupResult] = await connection.execute(
        `INSERT INTO \`groups\` (name, description, owner_id, is_public, invite_code)
         VALUES (?, ?, ?, ?, ?)`,
        [name, description || null, ownerId, isPublic, inviteCode]
      ) as any;

      const groupId = groupResult.insertId;

      // Add owner as member
      await connection.execute(
        `INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, 'owner')`,
        [groupId, ownerId]
      );

      // Add other members
      for (const memberId of memberIds) {
        if (memberId !== ownerId) {
          await connection.execute(
            `INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, 'member')`,
            [groupId, memberId]
          );
        }
      }

      // Create conversation
      const [convResult] = await connection.execute(
        `INSERT INTO conversations (type, group_id) VALUES ('group', ?)`,
        [groupId]
      ) as any;

      const conversationId = convResult.insertId;

      const group: GroupWithMembers = {
        id: groupId,
        name,
        description: description || null,
        avatar: null,
        owner_id: ownerId,
        max_members: 500,
        is_public: isPublic,
        invite_code: inviteCode,
        created_at: new Date(),
        updated_at: new Date(),
        memberCount: memberIds.filter(id => id !== ownerId).length + 1,
      };

      return { group, conversationId };
    });
  }

  async getGroupById(groupId: number): Promise<GroupWithMembers> {
    const group = await db.queryOne<Group>(
      'SELECT * FROM `groups` WHERE id = ?',
      [groupId]
    );

    if (!group) {
      throw new AppError('Group not found', 'GROUP_NOT_FOUND', 404);
    }

    const countResult = await db.queryOne<{ count: number }>(
      'SELECT COUNT(*) as count FROM group_members WHERE group_id = ?',
      [groupId]
    );

    return {
      ...group,
      memberCount: countResult?.count || 0,
    };
  }

  async getGroupMembers(groupId: number): Promise<GroupMemberDetails[]> {
    const members = await db.query<any>(
      `SELECT
        gm.id, gm.user_id, gm.role, gm.nickname, gm.joined_at,
        u.username, u.avatar
       FROM group_members gm
       JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = ?
       ORDER BY
         CASE gm.role WHEN 'owner' THEN 1 WHEN 'admin' THEN 2 ELSE 3 END,
         gm.joined_at`,
      [groupId]
    );

    return members.map(m => ({
      id: m.id,
      userId: m.user_id,
      username: m.username,
      avatar: m.avatar,
      role: m.role,
      nickname: m.nickname,
      joinedAt: m.joined_at,
    }));
  }

  async addMember(groupId: number, userId: number, addedBy: number): Promise<void> {
    // Verify addedBy has permission
    const adderMember = await this.getMemberRole(groupId, addedBy);
    if (!adderMember || adderMember.role === 'member') {
      throw new AppError('No permission to add members', 'FORBIDDEN', 403);
    }

    // Check if already member
    const existing = await db.queryOne<GroupMember>(
      'SELECT id FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, userId]
    );

    if (existing) {
      throw new AppError('User is already a member', 'ALREADY_MEMBER', 409);
    }

    // Check group capacity
    const group = await this.getGroupById(groupId);
    if (group.memberCount >= group.max_members) {
      throw new AppError('Group is full', 'GROUP_FULL', 400);
    }

    // Add member
    await db.insert(
      `INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, 'member')`,
      [groupId, userId]
    );
  }

  async removeMember(groupId: number, userId: number, removedBy: number): Promise<void> {
    // Verify removedBy has permission
    const removerMember = await this.getMemberRole(groupId, removedBy);
    if (!removerMember) {
      throw new AppError('No permission', 'FORBIDDEN', 403);
    }

    const targetMember = await this.getMemberRole(groupId, userId);
    if (!targetMember) {
      throw new AppError('User is not a member', 'NOT_MEMBER', 404);
    }

    // Owner cannot be removed
    if (targetMember.role === 'owner') {
      throw new AppError('Cannot remove group owner', 'FORBIDDEN', 403);
    }

    // Only owner and admin can remove members
    if (removerMember.role === 'member') {
      throw new AppError('No permission to remove members', 'FORBIDDEN', 403);
    }

    // Admin cannot remove other admins
    if (removerMember.role === 'admin' && targetMember.role === 'admin') {
      throw new AppError('Admins cannot remove other admins', 'FORBIDDEN', 403);
    }

    await db.delete(
      'DELETE FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, userId]
    );
  }

  async leaveGroup(groupId: number, userId: number): Promise<void> {
    const member = await this.getMemberRole(groupId, userId);
    if (!member) {
      throw new AppError('Not a member of this group', 'NOT_MEMBER', 404);
    }

    if (member.role === 'owner') {
      throw new AppError('Owner cannot leave the group. Transfer ownership or delete the group.', 'FORBIDDEN', 403);
    }

    await db.delete(
      'DELETE FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, userId]
    );
  }

  async updateMemberRole(groupId: number, userId: number, role: GroupRole, updatedBy: number): Promise<void> {
    // Only owner can update roles
    const updaterMember = await this.getMemberRole(groupId, updatedBy);
    if (!updaterMember || updaterMember.role !== 'owner') {
      throw new AppError('Only owner can update roles', 'FORBIDDEN', 403);
    }

    const targetMember = await this.getMemberRole(groupId, userId);
    if (!targetMember) {
      throw new AppError('User is not a member', 'NOT_MEMBER', 404);
    }

    if (role === 'owner') {
      // Transfer ownership
      await db.update(
        'UPDATE group_members SET role = ? WHERE group_id = ? AND user_id = ?',
        ['admin', groupId, updatedBy]
      );
      await db.update(
        'UPDATE `groups` SET owner_id = ? WHERE id = ?',
        [userId, groupId]
      );
    }

    await db.update(
      'UPDATE group_members SET role = ? WHERE group_id = ? AND user_id = ?',
      [role, groupId, userId]
    );
  }

  async updateGroup(groupId: number, userId: number, data: { name?: string; description?: string; avatar?: string }): Promise<GroupWithMembers> {
    // Verify permission
    const member = await this.getMemberRole(groupId, userId);
    if (!member || member.role === 'member') {
      throw new AppError('No permission to update group', 'FORBIDDEN', 403);
    }

    const updates: string[] = [];
    const values: any[] = [];

    if (data.name !== undefined) {
      updates.push('name = ?');
      values.push(data.name);
    }
    if (data.description !== undefined) {
      updates.push('description = ?');
      values.push(data.description);
    }
    if (data.avatar !== undefined) {
      updates.push('avatar = ?');
      values.push(data.avatar);
    }

    if (updates.length > 0) {
      values.push(groupId);
      await db.update(
        `UPDATE \`groups\` SET ${updates.join(', ')} WHERE id = ?`,
        values
      );
    }

    return this.getGroupById(groupId);
  }

  async deleteGroup(groupId: number, userId: number): Promise<void> {
    const member = await this.getMemberRole(groupId, userId);
    if (!member || member.role !== 'owner') {
      throw new AppError('Only owner can delete the group', 'FORBIDDEN', 403);
    }

    await db.delete('DELETE FROM `groups` WHERE id = ?', [groupId]);
  }

  async joinByInviteCode(inviteCode: string, userId: number): Promise<{ group: GroupWithMembers; conversationId: number }> {
    const group = await db.queryOne<Group>(
      'SELECT * FROM `groups` WHERE invite_code = ?',
      [inviteCode]
    );

    if (!group) {
      throw new AppError('Invalid invite code', 'INVALID_INVITE_CODE', 404);
    }

    // Check if already member
    const existing = await this.getMemberRole(group.id, userId);
    if (existing) {
      throw new AppError('Already a member of this group', 'ALREADY_MEMBER', 409);
    }

    // Check capacity
    const memberCount = (await db.queryOne<{ count: number }>(
      'SELECT COUNT(*) as count FROM group_members WHERE group_id = ?',
      [group.id]
    ))?.count || 0;

    if (memberCount >= group.max_members) {
      throw new AppError('Group is full', 'GROUP_FULL', 400);
    }

    // Add member
    await db.insert(
      `INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, 'member')`,
      [group.id, userId]
    );

    // Get conversation ID
    const conv = await db.queryOne<{ id: number }>(
      'SELECT id FROM conversations WHERE group_id = ?',
      [group.id]
    );

    return {
      group: { ...group, memberCount: memberCount + 1 },
      conversationId: conv?.id || 0,
    };
  }

  async getMemberRole(groupId: number, userId: number): Promise<GroupMember | null> {
    return db.queryOne<GroupMember>(
      'SELECT * FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, userId]
    );
  }

  async isGroupMember(groupId: number, userId: number): Promise<boolean> {
    const member = await this.getMemberRole(groupId, userId);
    return member !== null;
  }
}

export const groupService = new GroupService();
