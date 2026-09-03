import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppQueueMessage from '@/models/WhatsAppQueueMessage';

export async function GET(req: NextRequest) {
  const secret = req.headers.get('x-engine-secret');
  if (secret !== process.env.CRON_ENGINE_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await connectDB();

    const now = new Date();
    
    // Group by whatsappSessionId and get the first message that is due
    const messages = await WhatsAppQueueMessage.aggregate([
      { $match: { status: 'PENDING', scheduledAt: { $lte: now } } },
      { $sort: { scheduledAt: 1 } },
      {
        $group: {
          _id: '$whatsappSessionId',
          message: { $first: '$$ROOT' }
        }
      },
      { $replaceRoot: { newRoot: '$message' } }
    ]);

    return NextResponse.json(messages);
  } catch (err) {
    console.error('[internal/whatsapp/queue/next] Error:', err);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
