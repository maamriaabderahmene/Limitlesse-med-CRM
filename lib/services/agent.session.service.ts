import connectDB from '@/lib/db';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import WhatsAppMessageLog from '@/models/WhatsAppMessageLog';
import WhatsAppSession from '@/models/WhatsAppSession';
import { SessionService } from './openwa.sessions';
import { openwa } from '@/lib/whatsapp/client';
import { getWebhookReceiverUrl } from '@/lib/whatsapp/env';
import { WhatsAppSessionStatus, WhatsAppMessageStatus } from '@/types';

export interface AgentSession {
  _id: string;
  agentId: string;
  openwaSessionId: string;
  name: string;
  phoneNumber: string | null;
  pushName: string | null;
  status: WhatsAppSessionStatus | null;
  qrCode: string | null;
  connectedAt: Date | null;
  lastActiveAt: Date | null;
  createdAt: Date;
}

function mapOpenWAStatus(openwaStatus: string): string {
  switch (openwaStatus) {
    case 'ready':
    case 'connected':      return 'connected';
    case 'initializing':
    case 'qr_ready':
    case 'qr_available':
    case 'authenticating':
    case 'starting':
    case 'connecting':     return 'starting';
    case 'disconnected':   return 'disconnected';
    case 'failed':
    case 'error':          return 'error';
    case 'created':
    case 'stopped':        return 'stopped';
    default:               return 'stopped';
  }
}

function statusToAgentStatus(status: string): WhatsAppSessionStatus {
  const normalized = status.toUpperCase();
  const map: Record<string, WhatsAppSessionStatus> = {
    READY: WhatsAppSessionStatus.CONNECTED,
    CREATED: WhatsAppSessionStatus.STOPPED,
    STARTING: WhatsAppSessionStatus.STARTING,
    INITIALIZING: WhatsAppSessionStatus.STARTING,
    QR_READY: WhatsAppSessionStatus.STARTING,
    QR_AVAILABLE: WhatsAppSessionStatus.STARTING,
    PAIRING_CODE_READY: WhatsAppSessionStatus.STARTING,
    CONNECTING: WhatsAppSessionStatus.STARTING,
    AUTHENTICATING: WhatsAppSessionStatus.STARTING,
    ERROR: WhatsAppSessionStatus.ERROR,
    FAILED: WhatsAppSessionStatus.ERROR,
    DISCONNECTED: WhatsAppSessionStatus.DISCONNECTED,
    STOPPED: WhatsAppSessionStatus.STOPPED,
  };
  return map[normalized] || WhatsAppSessionStatus.STOPPED;
}

async function bridgeWhatsAppSession(agentId: string): Promise<AgentSession | null> {
  const waSession = await WhatsAppSession.findOne({ createdBy: agentId }).lean();
  if (!waSession) return null;
  const mapped = mapOpenWAStatus(waSession.status);
  const agentStatus = statusToAgentStatus(mapped);
  const created = await AgentWhatsAppSession.create({
    agentId,
    openwaSessionId: waSession.openwaId,
    name: waSession.name,
    status: agentStatus,
    phoneNumber: waSession.phone,
    pushName: waSession.pushName,
    connectedAt: agentStatus === WhatsAppSessionStatus.CONNECTED ? new Date() : null,
    lastActiveAt: waSession.lastActive ? new Date(waSession.lastActive) : undefined,
  });
  return {
    _id: created._id.toString(),
    agentId: created.agentId.toString(),
    openwaSessionId: created.openwaSessionId,
    name: created.name,
    phoneNumber: created.phoneNumber,
    pushName: created.pushName,
    status: created.status as WhatsAppSessionStatus,
    qrCode: created.qrCode || null,
    connectedAt: created.connectedAt,
    lastActiveAt: created.lastActiveAt,
    createdAt: created.createdAt,
  };
}

export const AgentSessionService = {
  async getOrCreateSession(agentId: string, agentName: string): Promise<AgentSession> {
    await connectDB();
    const existing = await AgentWhatsAppSession.findOne({ agentId }).lean();

    if (existing) {
      return {
        _id: existing._id.toString(),
        agentId: existing.agentId.toString(),
        openwaSessionId: existing.openwaSessionId,
        name: existing.name,
        phoneNumber: existing.phoneNumber,
        pushName: existing.pushName,
        status: existing.status as WhatsAppSessionStatus,
        qrCode: existing.qrCode || null,
        connectedAt: existing.connectedAt,
        lastActiveAt: existing.lastActiveAt,
        createdAt: existing.createdAt,
      };
    }

    const safeName = `agent-${agentName.toLowerCase().replace(/[^a-z0-9-]/g, '-')}-${Date.now().toString(36)}`;
    const openwaSession = await SessionService.create(safeName);

    const created = await AgentWhatsAppSession.create({
      agentId,
      openwaSessionId: openwaSession.id,
      name: openwaSession.name,
      status: WhatsAppSessionStatus.STOPPED,
    });

    return {
      _id: created._id.toString(),
      agentId: created.agentId.toString(),
      openwaSessionId: created.openwaSessionId,
      name: created.name,
      phoneNumber: created.phoneNumber,
      pushName: created.pushName,
      status: created.status as WhatsAppSessionStatus,
      qrCode: created.qrCode || null,
      connectedAt: created.connectedAt,
      lastActiveAt: created.lastActiveAt,
      createdAt: created.createdAt,
    };
  },

  async getLiveStatus(agentId: string): Promise<AgentSession | null> {
    await connectDB();
    const session = await AgentWhatsAppSession.findOne({ agentId }).lean();
    if (!session) {
      return bridgeWhatsAppSession(agentId);
    }

    const openwaSessionId = session.openwaSessionId;

    try {
      const live = await SessionService.get(openwaSessionId);
      const mappedStatus = mapOpenWAStatus(live.status);

      if (mappedStatus !== session.status || live.phone !== session.phoneNumber) {
        await AgentWhatsAppSession.updateOne(
          { _id: session._id },
          {
            $set: {
              status: mappedStatus,
              phoneNumber: live.phone || session.phoneNumber,
              pushName: live.pushName || session.pushName,
              lastActiveAt: live.lastActive ? new Date(live.lastActive) : session.lastActiveAt,
              connectedAt: mappedStatus === 'connected' ? new Date() : session.connectedAt,
            },
          }
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('404') || msg.includes('not found')) {
        await AgentWhatsAppSession.deleteOne({ _id: session._id });
        return null;
      }
      console.warn(`[AgentSession] Could not fetch live status for ${openwaSessionId}:`, err);
    }

    const refreshed = await AgentWhatsAppSession.findOne({ agentId }).lean();
    if (!refreshed) return null;

    return {
      _id: refreshed._id.toString(),
      agentId: refreshed.agentId.toString(),
      openwaSessionId: refreshed.openwaSessionId,
      name: refreshed.name,
      phoneNumber: refreshed.phoneNumber,
      pushName: refreshed.pushName,
      status: refreshed.status as WhatsAppSessionStatus,
      qrCode: refreshed.qrCode || null,
      connectedAt: refreshed.connectedAt,
      lastActiveAt: refreshed.lastActiveAt,
      createdAt: refreshed.createdAt,
    };
  },

  async startSession(agentId: string): Promise<AgentSession> {
    let session = await this.getOrCreateSession(agentId, '');
    try {
      await SessionService.start(session.openwaSessionId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('404') || msg.includes('not found')) {
        await AgentWhatsAppSession.deleteOne({ agentId });
        session = await this.getOrCreateSession(agentId, '');
        await SessionService.start(session.openwaSessionId);
      } else {
        throw err;
      }
    }

    const webhookSecret = process.env.WEBHOOK_SIGNING_SECRET || process.env.OPENWA_WEBHOOK_SECRET || '';
    const webhookUrl = getWebhookReceiverUrl();
    if (webhookUrl) {
      // Subscribe to everything; the receiver routes per event type.
      const events = ['*'];
      // OpenWA validates webhook payloads with forbidNonWhitelisted:true — any
      // field outside { url, events, secret, headers, filters, retryCount } makes
      // the create/update 400 and silently leaves the session with no webhook.
      // Only send whitelisted fields.
      const payload: { url: string; events: string[]; secret?: string } = {
        url: webhookUrl,
        events,
        ...(webhookSecret ? { secret: webhookSecret } : {}),
      };
      try {
        const existing = await openwa.listWebhooks(session.openwaSessionId).catch(() => []);
        const arr = Array.isArray(existing) ? existing : (existing?.data || existing?.webhooks || []);
        const current = arr && arr[0];
        // Re-point an existing webhook only when its URL drifted; otherwise leave it
        // (updating with the same secret is harmless but avoids needless churn).
        if (current && current.id) {
          if (current.url !== webhookUrl) {
            await openwa.updateWebhook(session.openwaSessionId, current.id, payload);
          }
        } else {
          await openwa.createWebhook(session.openwaSessionId, payload);
        }
      } catch (err) {
        console.warn('[AgentSession] Webhook registration failed:', err);
      }
    }

    await AgentWhatsAppSession.updateOne(
      { agentId },
      { $set: { status: WhatsAppSessionStatus.STARTING } }
    );
    return { ...session, status: WhatsAppSessionStatus.STARTING };
  },

  async pauseSession(agentId: string): Promise<AgentSession> {
    await connectDB();
    const session = await AgentWhatsAppSession.findOne({ agentId }).lean();
    if (!session) throw new Error('No session found for this agent');

    await SessionService.stop(session.openwaSessionId);
    await AgentWhatsAppSession.updateOne(
      { _id: session._id },
      { $set: { status: WhatsAppSessionStatus.STOPPED, connectedAt: null } }
    );

    return {
      _id: session._id.toString(),
      agentId: session.agentId.toString(),
      openwaSessionId: session.openwaSessionId,
      name: session.name,
      phoneNumber: session.phoneNumber,
      pushName: session.pushName,
      status: WhatsAppSessionStatus.STOPPED,
      qrCode: null,
      connectedAt: null,
      lastActiveAt: session.lastActiveAt,
      createdAt: session.createdAt,
    };
  },

  async deleteSession(agentId: string): Promise<void> {
    await connectDB();
    const session = await AgentWhatsAppSession.findOne({ agentId }).lean();
    if (!session) throw new Error('No session found for this agent');

    try {
      await SessionService.delete(session.openwaSessionId);
    } catch (err) {
      console.warn('[AgentSession] OpenWA delete failed, continuing:', err);
    }

    await AgentWhatsAppSession.deleteOne({ _id: session._id });
  },

  async forceKillSession(agentId: string): Promise<AgentSession> {
    await connectDB();
    const session = await AgentWhatsAppSession.findOne({ agentId }).lean();
    if (!session) throw new Error('No session found');

    await SessionService.forceKill(session.openwaSessionId);
    await AgentWhatsAppSession.updateOne(
      { _id: session._id },
      { $set: { status: WhatsAppSessionStatus.STOPPED } }
    );

    return {
      _id: session._id.toString(),
      agentId: session.agentId.toString(),
      openwaSessionId: session.openwaSessionId,
      name: session.name,
      phoneNumber: session.phoneNumber,
      pushName: session.pushName,
      status: WhatsAppSessionStatus.STOPPED,
      qrCode: null,
      connectedAt: session.connectedAt,
      lastActiveAt: session.lastActiveAt,
      createdAt: session.createdAt,
    };
  },

  async validateOwnership(agentId: string, openwaSessionId: string): Promise<boolean> {
    await connectDB();
    const session = await AgentWhatsAppSession.findOne({ openwaSessionId }).lean();
    if (!session) {
      const waSession = await WhatsAppSession.findOne({ createdBy: agentId, openwaId: openwaSessionId }).lean();
      return !!waSession;
    }
    return session?.agentId.toString() === agentId;
  },

  async getQR(agentId: string): Promise<{ qrCode: string; status: string } | null> {
    await connectDB();
    const session = await AgentWhatsAppSession.findOne({ agentId }).lean();
    if (!session) return null;
    try {
      return await SessionService.getQR(session.openwaSessionId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('404') || msg.includes('not found')) {
        await AgentWhatsAppSession.deleteOne({ _id: session._id });
      }
      return null;
    }
  },

  async logMessage(data: {
    agentId: string;
    sessionId: string;
    recipientType: 'client' | 'business' | 'bulk';
    recipientId: string;
    recipientPhone: string;
    templateName: string | null;
    templateId: string | null;
    messageBody: string;
    status: WhatsAppMessageStatus;
    openwaMessageId?: string;
    batchId?: string;
    errorMessage?: string;
  }) {
    await connectDB();
    return WhatsAppMessageLog.create({
      ...data,
      sentAt: data.status === WhatsAppMessageStatus.SENT ? new Date() : null,
    });
  },
};
