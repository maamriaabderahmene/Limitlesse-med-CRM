import { openwa } from './openwa.client';

export const GroupsService = {
  async list(sessionId: string, limit = 100, offset = 0) {
    return openwa.get(`/sessions/${sessionId}/groups?limit=${limit}&offset=${offset}`);
  },
  async create(sessionId: string, name: string, participants: string[]) {
    return openwa.post(`/sessions/${sessionId}/groups`, { name, participants });
  },
  async get(sessionId: string, groupId: string) {
    return openwa.get(`/sessions/${sessionId}/groups/${groupId}`);
  },
  async addParticipants(sessionId: string, groupId: string, participants: string[]) {
    return openwa.post(`/sessions/${sessionId}/groups/${groupId}/participants`, { participants });
  },
  async removeParticipants(sessionId: string, groupId: string, participants: string[]) {
    return openwa.delete(`/sessions/${sessionId}/groups/${groupId}/participants`, { participants });
  },
  async promote(sessionId: string, groupId: string, participants: string[]) {
    return openwa.post(`/sessions/${sessionId}/groups/${groupId}/participants/promote`, { participants });
  },
  async demote(sessionId: string, groupId: string, participants: string[]) {
    return openwa.post(`/sessions/${sessionId}/groups/${groupId}/participants/demote`, { participants });
  },
  async updateSubject(sessionId: string, groupId: string, subject: string) {
    return openwa.put(`/sessions/${sessionId}/groups/${groupId}/subject`, { subject });
  },
  async updateDescription(sessionId: string, groupId: string, description: string) {
    return openwa.put(`/sessions/${sessionId}/groups/${groupId}/description`, { description });
  },
  async leave(sessionId: string, groupId: string) {
    return openwa.post(`/sessions/${sessionId}/groups/${groupId}/leave`);
  },
  async getInviteCode(sessionId: string, groupId: string) {
    return openwa.get(`/sessions/${sessionId}/groups/${groupId}/invite-code`);
  },
  async revokeInviteCode(sessionId: string, groupId: string) {
    return openwa.post(`/sessions/${sessionId}/groups/${groupId}/invite-code/revoke`);
  },
};
