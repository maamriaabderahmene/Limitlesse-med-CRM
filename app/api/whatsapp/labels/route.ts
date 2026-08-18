import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import { openwa } from '@/lib/whatsapp/client';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import WhatsAppLabel from '@/models/WhatsAppLabel';

export async function GET() {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return successResponse([]);

    const labels = await openwa.listLabels(session.openwaSessionId);
    const data = Array.isArray(labels) ? labels : [];
    const sessionDb = await (await import('@/models/WhatsAppSession')).default.findOne({ openwaId: session.openwaSessionId });
    if (sessionDb) {
      for (const label of data) {
        await WhatsAppLabel.updateOne(
          { openwaId: label.id, sessionId: sessionDb._id },
          { $set: { name: label.name || label.label, colorHex: label.color || '', sessionId: sessionDb._id } },
          { upsert: true }
        );
      }
    }
    return successResponse(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load labels';
    return errorResponse('INTERNAL', message, 500);
  }
}
