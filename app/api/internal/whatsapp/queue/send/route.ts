import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import { nanoid } from 'nanoid';
import WhatsAppQueueMessage from '@/models/WhatsAppQueueMessage';
import WhatsAppMessageHistory from '@/models/WhatsAppMessageHistory';
import WhatsAppSession from '@/models/WhatsAppSession';
import { sendText } from '@/lib/openwa';
import { normalizePhone } from '@/lib/whatsapp/message-utils';

export async function POST(req: NextRequest) {
  const secret = req.headers.get('x-engine-secret');
  if (secret !== process.env.CRON_ENGINE_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { queueId, whatsappSessionId, engineId } = await req.json();
    if (!queueId || !whatsappSessionId || !engineId) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    await connectDB();

    const msg = await WhatsAppQueueMessage.findOne({ queueId });
    if (!msg) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 });
    }

    if (msg.status === 'SENT') {
      const history = await WhatsAppMessageHistory.findOne({ queueId });
      return NextResponse.json({ success: true, alreadySent: true, history });
    }

    if (msg.status !== 'PROCESSING' || msg.whatsappSessionId.toString() !== whatsappSessionId) {
      return NextResponse.json({ error: 'Invalid state or session' }, { status: 400 });
    }

    const session = await WhatsAppSession.findById(whatsappSessionId);
    if (!session || !session.openwaId) {
      return NextResponse.json({ error: 'Session not found or openwaId missing' }, { status: 404 });
    }

    const testMode = process.env.QUEUE_TEST_MODE === 'true';
    let success = false;
    let providerMessageId = null;
    let errorDetail = null;

    if (testMode) {
      const delay = Math.floor(Math.random() * 1500) + 500;
      await new Promise(r => setTimeout(r, delay));
      if (Math.random() > 0.1) {
        success = true;
        providerMessageId = 'test_' + nanoid();
      } else {
        errorDetail = 'Simulated test failure';
      }
    } else {
      try {
        const jid = normalizePhone(msg.phone);
        const result = await sendText(session.openwaId, jid, msg.message);
        success = true;
        providerMessageId = result.messageId;
      } catch (e: any) {
        errorDetail = e.message || 'Unknown provider error';
      }
    }

    if (success) {
      await WhatsAppQueueMessage.updateOne({ _id: msg._id }, { $set: { status: 'SENT', sentAt: new Date() } });
      
      const history = await WhatsAppMessageHistory.create({
        historyId: nanoid(),
        queueId: msg.queueId,
        campaignId: msg.campaignId,
        campaignName: msg.campaignName,
        userId: msg.userId,
        createdBy: msg.createdBy,
        whatsappSessionId: msg.whatsappSessionId,
        contactId: msg.contactId,
        contactType: msg.contactType,
        phone: msg.phone,
        message: msg.message,
        templateId: msg.templateId,
        templateName: msg.templateName,
        status: 'SUCCESS',
        scheduledAt: msg.scheduledAt,
        sentAt: new Date(),
        attempts: msg.attempts + 1,
        providerMessageId,
        engineId
      });

      await WhatsAppQueueMessage.deleteOne({ _id: msg._id });
      return NextResponse.json({ success: true, history });
    } else {
      const attempts = msg.attempts + 1;
      
      if (attempts >= 3) {
        await WhatsAppMessageHistory.create({
          historyId: nanoid(),
          queueId: msg.queueId,
          campaignId: msg.campaignId,
          campaignName: msg.campaignName,
          userId: msg.userId,
          createdBy: msg.createdBy,
          whatsappSessionId: msg.whatsappSessionId,
          contactId: msg.contactId,
          contactType: msg.contactType,
          phone: msg.phone,
          message: msg.message,
          templateId: msg.templateId,
          templateName: msg.templateName,
          status: 'FAILED',
          scheduledAt: msg.scheduledAt,
          attempts,
          error: errorDetail,
          engineId
        });
        await WhatsAppQueueMessage.deleteOne({ _id: msg._id });
        return NextResponse.json({ success: false, maxAttemptsReached: true, error: errorDetail });
      } else {
        await WhatsAppQueueMessage.updateOne(
          { _id: msg._id },
          {
            $set: {
              status: 'PENDING',
              attempts,
              lastAttemptAt: new Date(),
              lastError: errorDetail,
              scheduledAt: new Date(Date.now() + (attempts * 30000)),
              processingStartedAt: null,
              processingLeaseUntil: null,
              engineId: null
            }
          }
        );
        return NextResponse.json({ success: false, willRetry: true, error: errorDetail });
      }
    }
  } catch (err) {
    console.error('[internal/whatsapp/queue/send] Error:', err);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
