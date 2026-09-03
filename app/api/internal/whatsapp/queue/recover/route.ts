import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppQueueMessage from '@/models/WhatsAppQueueMessage';

export async function POST(req: NextRequest) {
  const secret = req.headers.get('x-engine-secret');
  if (secret !== process.env.CRON_ENGINE_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await connectDB();
    const now = new Date();
    
    const result = await WhatsAppQueueMessage.updateMany(
      { status: 'PROCESSING', processingLeaseUntil: { $lt: now } },
      {
        $set: {
          status: 'PENDING',
          processingStartedAt: null,
          processingLeaseUntil: null,
          engineId: null
        }
      }
    );

    return NextResponse.json({ recovered: result.modifiedCount });
  } catch (err) {
    console.error('[internal/whatsapp/queue/recover] Error:', err);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
