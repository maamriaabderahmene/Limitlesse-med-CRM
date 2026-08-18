function toDate(ts: unknown): Date {
  if (!ts) return new Date();
  if (typeof ts === 'number') return new Date(ts * 1000);
  if (typeof ts === 'string') {
    const d = new Date(ts);
    if (!isNaN(d.getTime())) return d;
    const n = Number(ts);
    if (!isNaN(n) && n > 1e10) return new Date(n * 1000);
  }
  if (ts instanceof Date && !isNaN(ts.getTime())) return ts;
  return new Date();
}

function mapMessageType(raw: string): string {
  const t = (raw || '').toLowerCase();
  if (t.includes('image')) return 'image';
  if (t.includes('video')) return 'video';
  if (t.includes('audio')) return 'audio';
  if (t.includes('document')) return 'document';
  if (t.includes('sticker')) return 'sticker';
  if (t.includes('location')) return 'location';
  if (t.includes('contact')) return 'contact';
  return 'text';
}

function normalizeMessageType(raw: string): string {
  const map: Record<string, string> = {
    conversation: 'text',
    extendedTextMessage: 'text',
    imageMessage: 'image',
    videoMessage: 'video',
    audioMessage: 'audio',
    documentMessage: 'document',
    stickerMessage: 'sticker',
    locationMessage: 'location',
    contactMessage: 'contact',
    senderKeyDistributionMessage: 'text',
    protocolMessage: 'text',
    listMessage: 'text',
    buttonsMessage: 'text',
    templateMessage: 'text',
    productMessage: 'text',
    orderMessage: 'text',
  };
  return map[raw] || raw || 'text';
}

export function extractOpenwaMessageId(msg: Record<string, unknown>): string {
  const key = msg.key as Record<string, unknown> | undefined;
  if (key?.id) return key.id as string;
  return (msg.messageId || msg.id || '') as string;
}

export function extractOpenwaChatId(msg: Record<string, unknown>, targetChatId?: string): string {
  const key = msg.key as Record<string, unknown> | undefined;
  if (key?.remoteJid) return key.remoteJid as string;
  return (msg.chatId as string) || targetChatId || '';
}

export function extractOpenwaFromMe(msg: Record<string, unknown>): boolean {
  const key = msg.key as Record<string, unknown> | undefined;
  if (key?.fromMe !== undefined) return key.fromMe as boolean;
  if (msg.fromMe !== undefined) return msg.fromMe as boolean;
  return false;
}

export function extractOpenwaBody(msg: Record<string, unknown>): string {
  const message = msg.message as Record<string, unknown> | undefined;
  if (!message) return (msg.body as string) || (msg.text as string) || (msg.caption as string) || '';
  for (const key of Object.keys(message)) {
    const content = message[key] as Record<string, unknown> | undefined;
    if (content?.text) return content.text as string;
    if (content?.caption) return content.caption as string;
  }
  if (message.conversation) return message.conversation as string;
  return (msg.body as string) || '';
}

export function extractOpenwaMessageType(msg: Record<string, unknown>): string {
  const message = msg.message as Record<string, unknown> | undefined;
  if (message) {
    const keys = Object.keys(message);
    if (keys.length > 0) {
      const normalized = normalizeMessageType(keys[0]);
      if (normalized !== 'text') return normalized;
    }
  }
  const fallback = mapMessageType((msg.messageType as string) || (msg.type as string) || '');
  if (fallback !== 'text') return fallback;
  if (message?.imageMessage) return 'image';
  if (message?.videoMessage) return 'video';
  if (message?.audioMessage) return 'audio';
  if (message?.documentMessage) return 'document';
  if (message?.stickerMessage) return 'sticker';
  if (message?.locationMessage) return 'location';
  if (message?.contactMessage) return 'contact';
  return 'text';
}

export function extractOpenwaMedia(msg: Record<string, unknown>): Record<string, string | null> {
  const message = msg.message as Record<string, unknown> | undefined;
  if (message) {
    const mediaMsg = Object.values(message)[0] as Record<string, unknown> | undefined;
    if (mediaMsg) {
      return {
        mediaUrl: (mediaMsg.url || mediaMsg.directPath || msg.mediaUrl || null) as string | null,
        mediaCaption: (mediaMsg.caption || msg.caption || null) as string | null,
        fileName: (mediaMsg.fileName || msg.fileName || null) as string | null,
        mediaMimeType: (mediaMsg.mimetype || msg.mimetype || null) as string | null,
      };
    }
  }
  const topLevelMedia = msg.media as Record<string, unknown> | undefined;
  if (topLevelMedia) {
    return {
      mediaUrl: (topLevelMedia.data || msg.mediaUrl || msg.url || null) as string | null,
      mediaCaption: (msg.caption || null) as string | null,
      fileName: (topLevelMedia.filename || msg.fileName || null) as string | null,
      mediaMimeType: (topLevelMedia.mimetype || msg.mimetype || null) as string | null,
    };
  }
  return {
    mediaUrl: (msg.mediaUrl || msg.url || null) as string | null,
    mediaCaption: (msg.caption || null) as string | null,
    fileName: (msg.fileName || null) as string | null,
    mediaMimeType: (msg.mimetype || null) as string | null,
  };
}

export function extractOpenwaTimestamp(msg: Record<string, unknown>): Date {
  const key = msg.key as Record<string, unknown> | undefined;
  const raw = msg.messageTimestamp ?? msg.timestamp ?? (key?.timestamp) ?? null;
  return toDate(raw);
}

export function extractOpenwaQuotedId(msg: Record<string, unknown>): string | null {
  const quoted = (msg.quotedMessage || msg.quoted) as Record<string, unknown> | undefined;
  if (quoted) return extractOpenwaMessageId(quoted as Record<string, unknown>);
  return (msg.quotedMessageId || null) as string | null;
}

export function normalizeOpenwaMessage(
  msg: Record<string, unknown>,
  targetChatId?: string
): Record<string, unknown> | null {
  const openwaMessageId = extractOpenwaMessageId(msg);
  if (!openwaMessageId) return null;

  const chatId = extractOpenwaChatId(msg, targetChatId);
  if (!chatId) return null;

  const fromMe = extractOpenwaFromMe(msg);
  const body = extractOpenwaBody(msg);
  const messageType = extractOpenwaMessageType(msg);
  const media = extractOpenwaMedia(msg);
  const ts = extractOpenwaTimestamp(msg);
  const quotedMessageId = extractOpenwaQuotedId(msg);
  const reaction =
    (msg.reaction as string | null) ||
    ((msg.metadata as Record<string, unknown> | undefined)?.reaction as string | null) ||
    null;

  return {
    chatId,
    fromMe,
    body,
    messageType,
    mediaUrl: media.mediaUrl,
    mediaCaption: media.mediaCaption,
    mediaMimeType: media.mediaMimeType,
    fileName: media.fileName,
    quotedMessageId,
    reaction,
    status: fromMe ? 'sent' : 'delivered',
    openwaMessageId,
    timestamp: ts,
  };
}

export function normalizePhone(chatId: string): string {
  const clean = chatId.replace(/\s/g, '');
  if (clean.includes('@')) return clean;
  const digits = clean.replace(/\D/g, '');
  return digits ? `${digits}@c.us` : clean;
}

const MONGO_ID_RE = /^[0-9a-fA-F]{24}$/;

export async function resolveOpenwaMessageId(
  localId: string,
  _openwaSessionId?: string
): Promise<string> {
  // If it already looks like an openwa message ID (contains @ or has Baileys format), return as-is
  if (localId.includes('@c.us') || localId.includes('@s.whatsapp.net')) return localId;
  // Baileys-style IDs often contain hyphens or are long hex strings that aren't Mongo IDs
  if (!MONGO_ID_RE.test(localId)) return localId;

  // It's a MongoDB ObjectId — look up the openwaMessageId
  try {
    const { default: connectDB } = await import('@/lib/db');
    await connectDB();
    const WhatsAppMessage = (await import('@/models/WhatsAppMessage')).default;

    // Search by _id (the Mongo ObjectId the frontend has)
    const msg = await WhatsAppMessage.findById(localId)
      .select('openwaMessageId')
      .lean();
    if (msg?.openwaMessageId) return msg.openwaMessageId as string;

    // Fallback: maybe the localId was stored as an openwaMessageId in another doc
    const byOpenwa = await WhatsAppMessage.findOne({ openwaMessageId: localId })
      .select('openwaMessageId')
      .lean();
    if (byOpenwa?.openwaMessageId) return byOpenwa.openwaMessageId as string;
  } catch {
    // DB error — return as-is
  }
  return localId;
}
