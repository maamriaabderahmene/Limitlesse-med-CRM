import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import WhatsAppConversation from '@/models/WhatsAppConversation';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import Client from '@/models/Client';
import { WhatsAppSessionStatus } from '@/types';
import { openwa } from '@/lib/whatsapp/client';

function tsToMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts > 1e10 ? ts : ts * 1000;
  if (typeof ts === 'string') {
    const d = new Date(ts).getTime();
    if (!isNaN(d)) return d;
    const n = Number(ts);
    if (!isNaN(n)) return n > 1e10 ? n : n * 1000;
    return 0;
  }
  if (ts instanceof Date) return ts.getTime();
  return 0;
}

async function resolveSession(agentId: string) {
  const dbSession = await AgentWhatsAppSession.findOne({ agentId }).lean();
  if (dbSession) return dbSession;
  return (
    (await AgentWhatsAppSession.findOne({ status: WhatsAppSessionStatus.CONNECTED })
      .sort({ lastActiveAt: -1 })
      .lean()) || null
  );
}

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;
  try {
    const { searchParams } = new URL(req.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100);
    const offset = parseInt(searchParams.get('offset') || '0');
    const status = searchParams.get('status') || 'active';
    const dbSession = await resolveSession(user!.id);
    if (!dbSession) return successResponse([]);
    const openwaSessionId = dbSession.openwaSessionId;
    let openwaChats: Record<string, unknown>[] = [];
    try {
      const live = await openwa.getSessionChats(openwaSessionId, { limit: '100', offset: '0' });
      openwaChats = Array.isArray(live) ? live : (live?.data || live?.chats || []);
    } catch (err) {
      console.warn('[Conversations] OpenWA fetch failed:', err instanceof Error ? err.message : err);
    }
    let localConversations: Record<string, unknown>[] = [];
    if (dbSession) {
      localConversations = await WhatsAppConversation.find({ sessionId: dbSession._id, status })
        .sort({ lastActivityAt: -1 }).limit(limit).lean();
    }
    const merged = new Map<string, Record<string, unknown>>();
    for (const chat of openwaChats) {
      const chatId = (chat.id || chat.chatId || '') as string;
      if (!chatId) continue;
      const lastMsg = chat.lastMessage as Record<string, unknown> | null;
      const lastMsgTs = lastMsg ? tsToMs(lastMsg.timestamp) : 0;
      const lastInteraction = tsToMs(chat.lastActivityAt || chat.lastInteraction || 0);
      const sortTime = lastMsgTs || lastInteraction || 0;
      merged.set(chatId, {
        chatId,
        name: (chat.name || chat.pushName || chatId.split('@')[0] || 'Unknown') as string,
        pushName: chat.pushName || null,
        lastMessage: lastMsg ? { text: (lastMsg.text || lastMsg.body || '') as string, timestamp: lastMsgTs ? new Date(lastMsgTs).toISOString() : '', fromMe: lastMsg.fromMe ?? false } : null,
        unreadCount: (chat.unreadCount ?? chat.unread ?? 0) as number,
        status: (chat.status || 'active') as string,
        lastActivityAt: sortTime ? new Date(sortTime).toISOString() : '',
        avatar: (chat.avatar || chat.profilePicture || null) as string | null,
        _sort: sortTime,
      });
    }
    for (const conv of localConversations) {
      const chatId = conv.chatId as string;
      if (!chatId) continue;
      if (!merged.has(chatId)) {
        const lastMsg = conv.lastMessage as Record<string, unknown> | null;
        const lastMsgTs = lastMsg ? tsToMs(lastMsg.timestamp) : 0;
        const act = tsToMs(conv.lastActivityAt);
        const sortTime = lastMsgTs || act || 0;
        merged.set(chatId, {
          chatId, name: (conv.name || conv.pushName || chatId.split('@')[0] || 'Unknown') as string,
          pushName: conv.pushName || null,
          lastMessage: lastMsg ? { text: (lastMsg.text || '') as string, timestamp: lastMsgTs ? new Date(lastMsgTs).toISOString() : '', fromMe: lastMsg.fromMe ?? false } : null,
          unreadCount: (conv.unreadCount ?? 0) as number, status: (conv.status || 'active') as string,
          lastActivityAt: sortTime ? new Date(sortTime).toISOString() : '', avatar: null, _sort: sortTime,
        });
      } else {
        const existing = merged.get(chatId)!;
        if (conv.name && !existing.name) existing.name = conv.name as string;
        if (conv.pushName && !existing.pushName) existing.pushName = conv.pushName as string;
        if (!existing.lastMessage && conv.lastMessage) {
          const lastMsg = conv.lastMessage as Record<string, unknown> | null;
          if (lastMsg) {
            const t = tsToMs(lastMsg.timestamp);
            existing.lastMessage = { text: (lastMsg.text || '') as string, timestamp: t ? new Date(t).toISOString() : '', fromMe: lastMsg.fromMe ?? false };
          }
        }
      }
    }
    
    // Map phone numbers to CRM client names
    const chatIds = Array.from(merged.keys());
    const phones = chatIds.map(id => id.split('@')[0]).filter(Boolean);
    const clients = await Client.find({ phoneNumbers: { $in: phones } }).select('fullName phoneNumbers').lean();
    
    const phoneToName = new Map<string, string>();
    for (const c of clients) {
      if (c.phoneNumbers && Array.isArray(c.phoneNumbers)) {
        for (const p of c.phoneNumbers) {
          phoneToName.set(p, c.fullName);
        }
      }
    }

    for (const [chatId, data] of Array.from(merged.entries())) {
      const phone = chatId.split('@')[0];
      const clientName = phoneToName.get(phone);
      if (clientName) {
        data.name = clientName;
      }
    }

    const sorted = Array.from(merged.values())
      .sort((a, b) => ((b._sort as number) || 0) - ((a._sort as number) || 0))
      .slice(offset, offset + limit);
    const cleaned = sorted.map(({ _sort: _, ...rest }) => rest);
    return successResponse(cleaned, { total: merged.size, page: Math.floor(offset / limit) + 1, limit, totalPages: Math.ceil(merged.size / limit) });
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to load conversations', 500);
  }
}
