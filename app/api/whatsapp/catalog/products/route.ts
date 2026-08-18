import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import { openwa } from '@/lib/whatsapp/client';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import WhatsAppProduct from '@/models/WhatsAppProduct';

export async function GET() {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return successResponse([]);

    const products = await openwa.listProducts(session.openwaSessionId);
    const data = Array.isArray(products) ? products : [];

    const sessionDb = await (await import('@/models/WhatsAppSession')).default.findOne({ openwaId: session.openwaSessionId });
    if (sessionDb) {
      for (const p of data) {
        await WhatsAppProduct.updateOne(
          { openwaId: p.id, sessionId: sessionDb._id },
          {
            $set: {
              name: p.name || '',
              description: p.description || '',
              price: p.price || 0,
              currency: p.currency || '',
              imageUrl: p.imageUrl || '',
              url: p.url || '',
              availability: p.availability || '',
              sessionId: sessionDb._id,
            },
          },
          { upsert: true }
        );
      }
    }
    return successResponse(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load products';
    return errorResponse('INTERNAL', message, 500);
  }
}
