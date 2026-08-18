# Per-Agent Session Management Guide

> Each CRM agent has their **own dedicated WhatsApp session**.  
> Agents can **Start**, **Pause** (Stop), and **Delete** their own sessions.  
> Agents **cannot** access or control other agents' sessions.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         CRM                                     │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐                         │
│  │ Agent A │  │ Agent B │  │ Agent C │                         │
│  │ 🟢 Conn │  │ 🔴 Stop │  │ 🟢 Conn │                         │
│  │Phone: +1│  │Phone: - │  │Phone:+44│                         │
│  └────┬────┘  └────┬────┘  └────┬────┘                         │
│       │            │            │                                │
│       ▼            ▼            ▼                                │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐                         │
│  │Session  │  │Session  │  │Session  │                         │
│  │  uuid-a │  │  uuid-b │  │  uuid-c │                         │
│  └────┬────┘  └────┬────┘  └────┬────┘                         │
│       │            │            │                                │
│       └────────────┼────────────┘                                │
│                    │                                             │
└────────────────────┼────────────────────────────────────────────┘
                     │
            ┌────────┴────────┐
            │   OpenWA API    │
            │  whatsapp.      │
            │  mmpharma.dev   │
            └─────────────────┘
```

### Security Rules

| Rule | Enforcement |
|------|-------------|
| One session per agent | Unique constraint on `agent_id` in DB |
| Agent can only use their session | Ownership check on every API call |
| Session actions are personal | Start/Pause/Delete affect only own session |
| No cross-agent messaging | Messages sent only through own session |

---

## Database Schema

### Agent Sessions Table

```sql
-- migrations/001_create_agent_whatsapp_sessions.sql

CREATE TABLE agent_whatsapp_sessions (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  openwa_session_id   UUID NOT NULL UNIQUE,
  name                VARCHAR(100) NOT NULL,
  phone_number        VARCHAR(20),
  push_name           VARCHAR(100),
  status              VARCHAR(20) NOT NULL DEFAULT 'stopped',
  qr_code             TEXT,
  connected_at        TIMESTAMPTZ,
  last_active_at      TIMESTAMPTZ,
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE UNIQUE INDEX idx_agent_sessions_agent_id 
  ON agent_whatsapp_sessions(agent_id);

CREATE UNIQUE INDEX idx_agent_sessions_openwa_id 
  ON agent_whatsapp_sessions(openwa_session_id);

CREATE INDEX idx_agent_sessions_status 
  ON agent_whatsapp_sessions(status);

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_agent_whatsapp_sessions_updated_at
  BEFORE UPDATE ON agent_whatsapp_sessions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

### Message Log Table (Audit)

```sql
-- migrations/002_create_whatsapp_message_log.sql

CREATE TABLE whatsapp_message_log (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id        UUID NOT NULL REFERENCES users(id),
  session_id      UUID NOT NULL,
  recipient_type  VARCHAR(20) NOT NULL, -- 'client' or 'business'
  recipient_id    UUID NOT NULL,
  recipient_phone VARCHAR(20) NOT NULL,
  template_id     UUID,
  template_name   VARCHAR(100),
  message_body    TEXT NOT NULL,
  status          VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending, sent, delivered, read, failed
  openwa_message_id VARCHAR(100),
  batch_id        VARCHAR(100),
  error_message   TEXT,
  sent_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_msg_log_agent ON whatsapp_message_log(agent_id);
CREATE INDEX idx_msg_log_sent_at ON whatsapp_message_log(sent_at);
CREATE INDEX idx_msg_log_status ON whatsapp_message_log(status);
CREATE INDEX idx_msg_log_recipient ON whatsapp_message_log(recipient_type, recipient_id);
```

---

## API Layer — Session Ownership Middleware

```typescript
// middleware/sessionOwnership.ts
import { Request, Response, NextFunction } from 'express';
import { db } from '../db';

export async function requireSessionOwnership(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const agentId = req.user?.id; // From auth middleware
  const { sessionId } = req.params;

  if (!agentId) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  // Check ownership
  const session = await db.agentWhatsappSessions.findByOpenwaSessionId(sessionId);

  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  if (session.agentId !== agentId) {
    // Log the unauthorized attempt
    console.warn(`[SECURITY] Agent ${agentId} attempted to access session ${sessionId} owned by ${session.agentId}`);
    return res.status(403).json({ error: 'Access denied: not your session' });
  }

  // Attach session to request for downstream use
  req.whatsappSession = session;
  next();
}
```

---

## Service Layer — Agent Session Manager

```typescript
// services/agent.session.service.ts
import { db } from '../db';
import { SessionService } from './openwa.sessions';
import { openwa } from './openwa.client';

export interface AgentSession {
  id: string;
  agentId: string;
  openwaSessionId: string;
  name: string;
  phoneNumber: string | null;
  pushName: string | null;
  status: string;
  connectedAt: Date | null;
  lastActiveAt: Date | null;
  createdAt: Date;
}

export const AgentSessionService = {
  /**
   * Get or create a session for an agent.
   * Every agent gets exactly one session record.
   */
  async getOrCreateSession(agentId: string, agentName: string): Promise<AgentSession> {
    let session = await db.agentWhatsappSessions.findByAgentId(agentId);

    if (!session) {
      // Create session in OpenWA
      const safeName = `agent-${agentName.toLowerCase().replace(/[^a-z0-9-]/g, '-')}-${Date.now().toString(36)}`;
      const openwaSession = await SessionService.create(safeName);

      // Store in CRM DB
      session = await db.agentWhatsappSessions.create({
        agentId,
        openwaSessionId: openwaSession.id,
        name: openwaSession.name,
        status: 'stopped',
      });
    }

    return session;
  },

  /**
   * Get the agent's session with live status from OpenWA.
   */
  async getLiveStatus(agentId: string): Promise<AgentSession | null> {
    const session = await db.agentWhatsappSessions.findByAgentId(agentId);
    if (!session) return null;

    try {
      // Fetch live status from OpenWA
      const live = await SessionService.get(session.openwaSessionId);

      // Update local DB if status changed
      if (live.status !== session.status || live.phone !== session.phoneNumber) {
        await db.agentWhatsappSessions.update(session.id, {
          status: live.status,
          phoneNumber: live.phone || session.phoneNumber,
          pushName: live.pushName || session.pushName,
          lastActiveAt: live.lastActive ? new Date(live.lastActive) : session.lastActiveAt,
          connectedAt: live.connectedAt ? new Date(live.connectedAt) : session.connectedAt,
        });

        // Refresh
        session = await db.agentWhatsappSessions.findByAgentId(agentId);
      }
    } catch (err) {
      // OpenWA may be unreachable — return cached data
      console.warn(`[AgentSession] Could not fetch live status for ${session.openwaSessionId}:`, err);
    }

    return session;
  },

  /**
   * Start the agent's session.
   */
  async startSession(agentId: string): Promise<AgentSession> {
    const session = await this.getOrCreateSession(agentId, '');

    await SessionService.start(session.openwaSessionId);

    await db.agentWhatsappSessions.update(session.id, {
      status: 'starting',
    });

    return { ...session, status: 'starting' };
  },

  /**
   * Pause (stop) the agent's session.
   */
  async pauseSession(agentId: string): Promise<AgentSession> {
    const session = await db.agentWhatsappSessions.findByAgentId(agentId);
    if (!session) throw new Error('No session found for this agent');

    await SessionService.stop(session.openwaSessionId);

    await db.agentWhatsappSessions.update(session.id, {
      status: 'stopped',
      connectedAt: null,
    });

    return { ...session, status: 'stopped' };
  },

  /**
   * Delete the agent's session entirely.
   */
  async deleteSession(agentId: string): Promise<void> {
    const session = await db.agentWhatsappSessions.findByAgentId(agentId);
    if (!session) throw new Error('No session found for this agent');

    // Delete from OpenWA first
    try {
      await SessionService.delete(session.openwaSessionId);
    } catch (err) {
      // If OpenWA delete fails (session already gone), continue
      console.warn('[AgentSession] OpenWA delete failed, continuing:', err);
    }

    // Delete from CRM DB
    await db.agentWhatsappSessions.delete(session.id);
  },

  /**
   * Force-kill a stuck session.
   */
  async forceKillSession(agentId: string): Promise<AgentSession> {
    const session = await db.agentWhatsappSessions.findByAgentId(agentId);
    if (!session) throw new Error('No session found');

    await SessionService.forceKill(session.openwaSessionId);

    await db.agentWhatsappSessions.update(session.id, {
      status: 'stopped',
    });

    return { ...session, status: 'stopped' };
  },

  /**
   * Validate that a session belongs to an agent.
   */
  async validateOwnership(agentId: string, openwaSessionId: string): Promise<boolean> {
    const session = await db.agentWhatsappSessions.findByOpenwaSessionId(openwaSessionId);
    return session?.agentId === agentId;
  },

  /**
   * Get QR code for authentication.
   */
  async getQR(agentId: string): Promise<{ qrCode: string; status: string } | null> {
    const session = await db.agentWhatsappSessions.findByAgentId(agentId);
    if (!session) return null;

    return SessionService.getQR(session.openwaSessionId);
  },

  /**
   * Poll for QR code until connected or timeout.
   */
  async pollQR(
    agentId: string,
    onQR: (qr: string) => void,
    onConnected: () => void,
    onError: (err: string) => void,
    timeoutMs = 120000
  ): Promise<void> {
    const startTime = Date.now();

    const poll = async () => {
      if (Date.now() - startTime > timeoutMs) {
        onError('QR code scanning timed out. Please try again.');
        return;
      }

      try {
        const session = await this.getLiveStatus(agentId);
        if (!session) {
          onError('Session not found');
          return;
        }

        if (session.status === 'connected') {
          onConnected();
          return;
        }

        const qr = await this.getQR(agentId);
        if (qr?.qrCode && qr.status === 'qr_available') {
          onQR(qr.qrCode);
        }

        setTimeout(poll, 3000);
      } catch (err) {
        onError(err instanceof Error ? err.message : 'Polling failed');
      }
    };

    poll();
  },
};
```

---

## Frontend — Session Manager Hook

```typescript
// hooks/useAgentSession.ts
import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from './useAuth';
import { AgentSessionService } from '../services/agent.session.service';

export interface SessionState {
  id: string | null;
  openwaSessionId: string | null;
  name: string;
  status: 'stopped' | 'starting' | 'connected' | 'disconnected' | 'error' | null;
  phoneNumber: string | null;
  qrCode: string | null;
  loading: boolean;
  error: string | null;
}

export function useAgentSession() {
  const { user } = useAuth();
  const [state, setState] = useState<SessionState>({
    id: null,
    openwaSessionId: null,
    name: '',
    status: null,
    phoneNumber: null,
    qrCode: null,
    loading: false,
    error: null,
  });

  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load session on mount
  useEffect(() => {
    if (user?.id) {
      refresh();
    }
    return () => {
      if (pollRef.current) clearTimeout(pollRef.current);
    };
  }, [user?.id]);

  const refresh = useCallback(async () => {
    if (!user?.id) return;
    setState((s) => ({ ...s, loading: true, error: null }));

    try {
      const session = await AgentSessionService.getLiveStatus(user.id);
      if (session) {
        setState((s) => ({
          ...s,
          id: session.id,
          openwaSessionId: session.openwaSessionId,
          name: session.name,
          status: session.status as SessionState['status'],
          phoneNumber: session.phoneNumber,
          loading: false,
        }));
      } else {
        setState((s) => ({ ...s, status: null, loading: false }));
      }
    } catch (err) {
      setState((s) => ({
        ...s,
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to load session',
      }));
    }
  }, [user?.id]);

  const start = useCallback(async () => {
    if (!user?.id) return;
    setState((s) => ({ ...s, loading: true, error: null }));

    try {
      await AgentSessionService.startSession(user.id);
      setState((s) => ({ ...s, status: 'starting', loading: false }));

      // Start polling for QR/connection
      pollRef.current = setTimeout(async function poll() {
        try {
          const qr = await AgentSessionService.getQR(user.id);
          if (qr?.qrCode) {
            setState((s) => ({ ...s, qrCode: qr.qrCode }));
          }

          const session = await AgentSessionService.getLiveStatus(user.id);
          if (session?.status === 'connected') {
            setState((s) => ({
              ...s,
              status: 'connected',
              phoneNumber: session.phoneNumber,
              qrCode: null,
            }));
            return; // Stop polling
          }

          pollRef.current = setTimeout(poll, 3000);
        } catch {
          pollRef.current = setTimeout(poll, 5000);
        }
      }, 1000);
    } catch (err) {
      setState((s) => ({
        ...s,
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to start',
      }));
    }
  }, [user?.id]);

  const pause = useCallback(async () => {
    if (!user?.id) return;
    setState((s) => ({ ...s, loading: true }));

    try {
      await AgentSessionService.pauseSession(user.id);
      if (pollRef.current) clearTimeout(pollRef.current);
      setState((s) => ({ ...s, status: 'stopped', qrCode: null, loading: false }));
    } catch (err) {
      setState((s) => ({
        ...s,
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to pause',
      }));
    }
  }, [user?.id]);

  const deleteSession = useCallback(async () => {
    if (!user?.id) return;
    setState((s) => ({ ...s, loading: true }));

    try {
      await AgentSessionService.deleteSession(user.id);
      if (pollRef.current) clearTimeout(pollRef.current);
      setState({
        id: null,
        openwaSessionId: null,
        name: '',
        status: null,
        phoneNumber: null,
        qrCode: null,
        loading: false,
        error: null,
      });
    } catch (err) {
      setState((s) => ({
        ...s,
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to delete',
      }));
    }
  }, [user?.id]);

  return {
    ...state,
    refresh,
    start,
    pause,
    delete: deleteSession,
  };
}
```

---

## React Component — Session Control Panel

```tsx
// components/whatsapp/SessionControlPanel.tsx
import { useAgentSession } from '../../hooks/useAgentSession';
import { Play, Square, Trash2, RefreshCw, Loader2, Smartphone, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';

export function SessionControlPanel() {
  const session = useAgentSession();

  const handleStart = async () => {
    await session.start();
    toast.success('Session starting... Scan QR code when it appears');
  };

  const handlePause = async () => {
    await session.pause();
    toast.success('Session paused');
  };

  const handleDelete = async () => {
    if (!confirm('Delete your WhatsApp session? You\'ll need to reconnect from scratch.')) return;
    await session.delete();
    toast.success('Session deleted');
  };

  const statusConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
    stopped: { label: 'Stopped', color: '#6b7280', icon: <Square size={16} /> },
    starting: { label: 'Starting...', color: '#eab308', icon: <Loader2 size={16} className="animate-spin" /> },
    connected: { label: 'Connected', color: '#22c55e', icon: <CheckCircle size={16} /> },
    disconnected: { label: 'Disconnected', color: '#ef4444', icon: <Smartphone size={16} /> },
    error: { label: 'Error', color: '#dc2626', icon: <Smartphone size={16} /> },
  };

  const current = session.status ? statusConfig[session.status] : null;

  return (
    <div className="session-control-panel">
      {/* Status Header */}
      <div className="panel-header">
        <div className="status-badge" style={{ color: current?.color || '#6b7280' }}>
          {current?.icon}
          <span>{current?.label || 'No Session'}</span>
        </div>
        {session.phoneNumber && (
          <span className="phone-number">{session.phoneNumber}</span>
        )}
      </div>

      {/* QR Code Display */}
      {session.qrCode && session.status === 'starting' && (
        <div className="qr-display">
          <img src={session.qrCode} alt="Scan with WhatsApp" />
          <p>Scan with WhatsApp → Settings → Linked Devices</p>
        </div>
      )}

      {/* Action Buttons */}
      <div className="panel-actions">
        {session.status === 'connected' ? (
          <button onClick={handlePause} disabled={session.loading} className="btn-secondary">
            <Square size={16} /> Pause
          </button>
        ) : (
          <button onClick={handleStart} disabled={session.loading || !session.openwaSessionId} className="btn-primary">
            {session.loading ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
            Start Session
          </button>
        )}

        <button onClick={handleDelete} disabled={session.loading || !session.openwaSessionId} className="btn-danger">
          <Trash2 size={16} /> Delete
        </button>

        <button onClick={session.refresh} disabled={session.loading} className="btn-ghost">
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {session.error && (
        <div className="error-message">{session.error}</div>
      )}
    </div>
  );
}
```

---

## Backend Routes

```typescript
// routes/whatsapp-session.routes.ts
import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { AgentSessionService } from '../services/agent.session.service';

const router = Router();

// All routes require authentication
router.use(authenticate);

/** GET /api/whatsapp/session — Get current agent's session */
router.get('/session', async (req, res) => {
  try {
    const session = await AgentSessionService.getLiveStatus(req.user.id);
    res.json(session || { status: 'none' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get session' });
  }
});

/** POST /api/whatsapp/session/start — Start agent's session */
router.post('/session/start', async (req, res) => {
  try {
    const session = await AgentSessionService.startSession(req.user.id);
    res.json(session);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start' });
  }
});

/** POST /api/whatsapp/session/pause — Pause agent's session */
router.post('/session/pause', async (req, res) => {
  try {
    const session = await AgentSessionService.pauseSession(req.user.id);
    res.json(session);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to pause' });
  }
});

/** DELETE /api/whatsapp/session — Delete agent's session */
router.delete('/session', async (req, res) => {
  try {
    await AgentSessionService.deleteSession(req.user.id);
    res.json({ message: 'Session deleted' });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete' });
  }
});

/** GET /api/whatsapp/session/qr — Get QR code */
router.get('/session/qr', async (req, res) => {
  try {
    const qr = await AgentSessionService.getQR(req.user.id);
    res.json(qr || { qrCode: null, status: 'none' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get QR' });
  }
});

/** POST /api/whatsapp/send — Send a message (enforces session ownership) */
router.post('/send', async (req, res) => {
  try {
    const { recipientPhone, message, templateName, variables } = req.body;

    // Get agent's session
    const session = await AgentSessionService.getLiveStatus(req.user.id);
    if (!session || session.status !== 'connected') {
      return res.status(400).json({ error: 'No active session. Please connect WhatsApp first.' });
    }

    // Validate ownership (belt and suspenders)
    const owns = await AgentSessionService.validateOwnership(req.user.id, session.openwaSessionId);
    if (!owns) {
      return res.status(403).json({ error: 'Session ownership mismatch' });
    }

    // Send via OpenWA
    let result;
    if (templateName) {
      result = await openwa.post(`/sessions/${session.openwaSessionId}/messages/send-template`, {
        chatId: `${recipientPhone}@c.us`,
        templateName,
        vars: variables || {},
      });
    } else {
      result = await openwa.post(`/sessions/${session.openwaSessionId}/messages/send-text`, {
        chatId: `${recipientPhone}@c.us`,
        text: message,
      });
    }

    // Log the send
    await db.whatsappMessageLog.create({
      agentId: req.user.id,
      sessionId: session.openwaSessionId,
      recipientType: req.body.recipientType || 'client',
      recipientId: req.body.recipientId,
      recipientPhone,
      templateName: templateName || null,
      messageBody: message,
      status: 'sent',
      openwaMessageId: result.messageId,
      sentAt: new Date(),
    });

    res.json({ success: true, messageId: result.messageId });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Send failed' });
  }
});

/** POST /api/whatsapp/send-bulk — Bulk send to multiple recipients */
router.post('/send-bulk', async (req, res) => {
  try {
    const { recipients, templateName, variables } = req.body;

    const session = await AgentSessionService.getLiveStatus(req.user.id);
    if (!session || session.status !== 'connected') {
      return res.status(400).json({ error: 'No active session' });
    }

    // Build messages array
    const messages = recipients.map((r: any) => ({
      chatId: `${r.phone}@c.us`,
      type: 'text' as const,
      content: {
        text: templateName
          ? `Using template: ${templateName}` // Server-side template resolution
          : r.message,
      },
    }));

    // Send bulk via OpenWA
    const result = await openwa.post(`/sessions/${session.openwaSessionId}/messages/send-bulk`, {
      messages,
      options: {
        delayBetweenMessages: 2000,
        randomizeDelay: true,
        stopOnError: false,
      },
    });

    // Log bulk send
    await db.whatsappMessageLog.create({
      agentId: req.user.id,
      sessionId: session.openwaSessionId,
      recipientType: 'bulk',
      recipientId: 'bulk',
      recipientPhone: recipients.map((r: any) => r.phone).join(','),
      templateName: templateName || null,
      messageBody: `Bulk send to ${recipients.length} recipients`,
      status: 'pending',
      batchId: result.batchId,
      sentAt: new Date(),
    });

    res.json({ success: true, batchId: result.batchId });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Bulk send failed' });
  }
});

export default router;
```

---

## Environment Variables

```env
# OpenWA Configuration
OPENWA_BASE_URL=https://whatsapp.mmpharma.dev/api
OPENWA_API_KEY=owa_k1_your_admin_api_key_here
OPENWA_WEBHOOK_SECRET=your_webhook_secret_for_hmac_verification

# CRM Webhook endpoint (must be publicly accessible)
OPENWA_WEBHOOK_URL=https://your-crm.com/api/webhooks/whatsapp

# Rate limiting
OPENWA_DEFAULT_DELAY_MS=2000
OPENWA_BULK_DELAY_MS=2000
OPENWA_MAX_BULK_SIZE=100
```
