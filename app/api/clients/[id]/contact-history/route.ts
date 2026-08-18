import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import Client from '@/models/Client';
import ContactNote from '@/models/ContactNote';
import WhatsAppMessage from '@/models/WhatsAppMessage';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';

function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id) && new mongoose.Types.ObjectId(id).toString() === id;
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { id } = params;
    if (!isValidObjectId(id)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid client ID', 400);
    }

    await connectDB();

    const client = await Client.findById(id).lean();
    if (!client) {
      return errorResponse('NOT_FOUND', 'Client not found', 404);
    }

    const clientPhone = client.phoneNumbers?.[0] || '';
    const chatId = clientPhone ? `${clientPhone.replace(/\D/g, '')}@c.us` : '';

    const dbSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();

    const limit = Math.min(Number(req.nextUrl.searchParams.get('limit')) || 50, 100);
    const type = req.nextUrl.searchParams.get('type'); // 'notes' | 'messages' | undefined (all)

    const notes = !type || type === 'notes' ? await ContactNote.find({ clientId: id })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('createdBy', 'fullName')
      .lean() : [];

    let messages: Record<string, unknown>[] = [];
    if ((!type || type === 'messages') && chatId && dbSession) {
      messages = await WhatsAppMessage.find({
        sessionId: dbSession._id,
        chatId,
      })
        .sort({ timestamp: -1 })
        .limit(limit)
        .lean();
    }

    const timeline: Record<string, unknown>[] = [
      ...notes.map((n) => ({
        _id: n._id,
        type: 'note',
        noteId: n.noteId,
        note: n.note,
        createdBy: n.createdBy,
        createdAt: n.createdAt,
      })),
      ...messages.map((m) => ({
        _id: m._id,
        type: 'message',
        body: m.body,
        fromMe: m.fromMe,
        messageType: m.messageType,
        mediaUrl: m.mediaUrl,
        status: m.status,
        chatId: m.chatId,
        createdAt: m.timestamp,
      })),
    ];

    timeline.sort((a, b) => new Date(b.createdAt as string).getTime() - new Date(a.createdAt as string).getTime());

    const lastContact = timeline[0] || null;
    let lastContactSummary = 'Never Contacted';
    if (lastContact) {
      const diff = Date.now() - new Date(lastContact.createdAt as string).getTime();
      const days = Math.floor(diff / 86400000);
      if (days === 0) lastContactSummary = 'Today';
      else if (days === 1) lastContactSummary = 'Yesterday';
      else lastContactSummary = `${days} days ago`;
      lastContactSummary += lastContact.type === 'message'
        ? ' via WhatsApp'
        : ' via Note';
    }

    return successResponse({
      timeline: timeline.slice(0, limit),
      summary: lastContactSummary,
      lastContact,
      totalNotes: notes.length,
      totalMessages: messages.length,
    });
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to load contact history', 500);
  }
}
