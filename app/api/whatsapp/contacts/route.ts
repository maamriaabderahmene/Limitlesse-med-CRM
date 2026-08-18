import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppContact from '@/models/WhatsAppContact';
import WhatsAppSession from '@/models/WhatsAppSession';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { requireAuth } from '@/lib/utils/roleGuard';
import { errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const page = Math.max(1, Number(req.nextUrl.searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.nextUrl.searchParams.get('limit')) || 20));
    const skip = (page - 1) * limit;
    const search = req.nextUrl.searchParams.get('search') || '';
    const sessionId = req.nextUrl.searchParams.get('sessionId');

    const filter: Record<string, unknown> = {};
    if (sessionId) filter.sessionId = sessionId;
    if (search) {
      filter.$or = [
        { phone: { $regex: search, $options: 'i' } },
        { pushName: { $regex: search, $options: 'i' } },
        { openwaId: { $regex: search, $options: 'i' } },
      ];
    }

    const agentSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();
    if (agentSession) {
      filter.sessionId = agentSession._id;
    }

    if (!sessionId && !agentSession) {
      const sessions = await WhatsAppSession.find({ createdBy: user!.id }).lean();
      filter.sessionId = { $in: sessions.map((s) => s._id) };
    }

    const [contacts, total] = await Promise.all([
      WhatsAppContact.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      WhatsAppContact.countDocuments(filter),
    ]);

    if (contacts.length === 0 && !search) {
      try {
        const liveSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();
        if (liveSession) {
          const openwaContacts = await openwa.listContacts(liveSession.openwaSessionId, { limit: 50 });
          const contactsArr = Array.isArray(openwaContacts) ? openwaContacts : [];
          if (contactsArr.length > 0) {
            for (const c of contactsArr) {
              await WhatsAppContact.findOneAndUpdate(
                { sessionId: liveSession._id, phone: c.id || c.number || c.phone || '' },
                {
                  $set: {
                    openwaId: c.id || c.openwaId || '',
                    phone: c.number || c.phone || c.id || '',
                    pushName: c.pushName || c.name || null,
                    profilePicUrl: c.profilePicUrl || c.profilePicture || null,
                    isBlocked: c.isBlocked || false,
                    isBusiness: c.isBusiness || false,
                    lastSeen: c.lastSeen ? new Date(c.lastSeen) : null,
                    sessionId: liveSession._id,
                  },
                },
                { upsert: true, new: true }
              );
            }
          }
        }
      } catch {
        console.warn('[Contacts] OpenWA sync failed');
      }

      const [syncedContacts, syncedTotal] = await Promise.all([
        WhatsAppContact.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        WhatsAppContact.countDocuments(filter),
      ]);

      return paginatedResponse(syncedContacts, syncedTotal, page, limit);
    }

    return paginatedResponse(contacts, total, page, limit);
  } catch {
    return errorResponse('INTERNAL', 'Failed to list contacts', 500);
  }
}
