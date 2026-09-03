import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppSession from '@/models/WhatsAppSession';

export async function GET(req: NextRequest) {
  const secret = req.headers.get('x-engine-secret');
  if (secret !== process.env.CRON_ENGINE_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await connectDB();
    const sessions = await WhatsAppSession.find({}, '_id openwaId name status phone').lean();
    return NextResponse.json(sessions);
  } catch (err) {
    console.error('[internal/whatsapp/queue/sessions] Error:', err);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
