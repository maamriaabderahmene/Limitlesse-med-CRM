import connectDB from '@/lib/db';
import { openwa } from '@/lib/services/openwa.client';
import WhatsAppGroup from '@/models/WhatsAppGroup';

interface GroupResult {
  id: string;
  name: string;
}

export async function createSupportGroup(
  sessionId: string,
  name: string,
  participants: string[],
  admins: string[]
) {
  try {
    await connectDB();

    const groupResult = await openwa.post<GroupResult>(`/sessions/${sessionId}/groups/create`, {
      name,
      participants,
    });

    const groupId = groupResult.id;

    for (const admin of admins) {
      try {
        await openwa.post(`/sessions/${sessionId}/groups/${groupId}/promote`, {
          participant: admin,
        });
      } catch (promoteErr) {
        console.warn(`[group-support-desk] Failed to promote ${admin}:`, promoteErr);
      }
    }

    await WhatsAppGroup.create({
      openwaId: groupId,
      sessionId,
      name,
      subject: name,
      description: '',
      participants: participants.map((p) => ({
        contactId: p,
        isAdmin: admins.includes(p),
        joinedAt: new Date(),
      })),
      inviteCode: '',
    });

    return { success: true, groupId, name };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[group-support-desk] Error:', err);
    throw new Error(`Failed to create support group: ${message}`);
  }
}
