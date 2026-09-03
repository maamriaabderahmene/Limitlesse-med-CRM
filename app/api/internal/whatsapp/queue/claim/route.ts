import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppQueueMessage from '@/models/WhatsAppQueueMessage';

export async function POST(req: NextRequest) {
  const secret = req.headers.get('x-engine-secret');
  if (secret !== process.env.CRON_ENGINE_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { queueId, engineId } = await req.json();
    if (!queueId || !engineId) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    await connectDB();

    const claimed = await WhatsAppQueueMessage.findOneAndUpdate(
      { queueId, status: 'PENDING', scheduledAt: { $lte: new Date() } },
      {
        $set: {
          status: 'PROCESSING',
          processingStartedAt: new Date(),
          processingLeaseUntil: new Date(Date.now() + 120000), // 2 minutes
          engineId
        }
      },
      { new: true }
    );

    return NextResponse.json(claimed);
  } catch (err) {
    console.error('[internal/whatsapp/queue/claim] Error:', err);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
