# OpenWA CRM Fix Plan Prompt — Session State Detection, Multi-Type Templates & Full Use Cases

> **Repository:** `https://github.com/maamriaabderahmene/OpenWA`  
> **Integration Type:** CRM embedding via REST API + Webhooks  
> **Purpose:** Fix session state sync bug + enhance message templates to support all media types + implement all remaining use cases

---

## PART 1 — CRITICAL BUG FIX: Session State Detection

### 1.1 Problem Description

The CRM has a **state synchronization bug** between OpenWA and the CRM:

| What the User Does | What OpenWA Shows | What CRM Shows |
|---|---|---|
| Click "Start Session" | Session is `starting` / `connected` | Still shows "No session" or stale status |
| QR code scanned | Connected with phone number | Status stuck at "starting" or blank |
| Refresh page | Same — connected | Sometimes updates, sometimes not |
| Click Start again | "Already started" error | Still doesn't show connected state |

**Root cause analysis:**
1. The `useAgentSession` hook calls `getLiveStatus()` on mount, but does NOT re-fetch when the OpenWA session state transitions (`starting` → `connected`)
2. After calling `POST /sessions/{id}/start`, the code sets local state to `'starting'` but never polls OpenWA for the actual state transition
3. The `getLiveStatus()` function in `AgentSessionService` fetches from OpenWA, but if the CRM state doesn't trigger a re-render, the UI stays stale
4. The QR code polling loop stops when `qrCode` is available but does NOT continue polling until `status === 'connected'`
5. Race condition: `getOrCreateSession` creates the session but `getLiveStatus` may be called before the DB write completes

### 1.2 Fix: Instant State Management with Real-Time Polling

#### A. Enhanced `useAgentSession` Hook with Continuous Polling

Replace the existing hook with this corrected version:

```typescript
// hooks/useAgentSession.ts — FIXED VERSION
import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from './useAuth';
import { AgentSessionService } from '../services/agent.session.service';

export interface SessionState {
  id: string | null;
  openwaSessionId: string | null;
  name: string;
  status: 'stopped' | 'starting' | 'connected' | 'disconnected' | 'error' | null;
  phoneNumber: string | null;
  pushName: string | null;
  qrCode: string | null;
  loading: boolean;
  error: string | null;
}

const POLL_INTERVAL_MS = 3000;      // Poll every 3s during startup
const CONNECTED_POLL_MS = 30000;    // Poll every 30s when connected
const MAX_STARTUP_POLL_TIME = 300000; // Stop polling after 5 min

export function useAgentSession() {
  const { user } = useAuth();
  const [state, setState] = useState<SessionState>({
    id: null,
    openwaSessionId: null,
    name: '',
    status: null,
    phoneNumber: null,
    pushName: null,
    qrCode: null,
    loading: false,
    error: null,
  });

  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollStartTimeRef = useRef<number>(0);
  const isMountedRef = useRef(true);

  // Cleanup on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (pollTimerRef.current) {
        clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, []);

  // Load session on mount / user change
  useEffect(() => {
    if (user?.id) {
      refresh();
    }
  }, [user?.id]);

  /**
   * Core refresh — fetches live status from OpenWA and syncs to CRM state.
   * This is the single source of truth for session state.
   */
  const refresh = useCallback(async (silent = false) => {
    if (!user?.id) return;
    if (!silent) {
      setState((s) => ({ ...s, loading: true, error: null }));
    }

    try {
      const session = await AgentSessionService.getLiveStatus(user.id);
      if (!isMountedRef.current) return;

      if (session) {
        setState((s) => ({
          ...s,
          id: session.id,
          openwaSessionId: session.openwaSessionId,
          name: session.name,
          status: session.status as SessionState['status'],
          phoneNumber: session.phoneNumber,
          pushName: session.pushName,
          loading: false,
          error: null,
        }));
      } else {
        setState((s) => ({
          ...s,
          status: null,
          loading: false,
          error: null,
        }));
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      setState((s) => ({
        ...s,
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to load session',
      }));
    }
  }, [user?.id]);

  /**
   * Smart polling loop — continues until connected or timeout.
   * This is the KEY fix: it keeps polling OpenWA until the session
   * reaches 'connected' state, syncing to CRM after every poll.
   */
  const startPolling = useCallback(() => {
    // Clear any existing poll
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
    }

    pollStartTimeRef.current = Date.now();

    const poll = async () => {
      if (!isMountedRef.current) return;

      // Timeout guard
      if (Date.now() - pollStartTimeRef.current > MAX_STARTUP_POLL_TIME) {
        setState((s) => ({
          ...s,
          error: 'Connection timed out. Please try again.',
          loading: false,
        }));
        return;
      }

      try {
        // ALWAYS fetch fresh from OpenWA — this is the fix
        const session = await AgentSessionService.getLiveStatus(user!.id);
        if (!isMountedRef.current) return;

        if (session) {
          // Sync to CRM state
          setState((s) => ({
            ...s,
            id: session.id,
            openwaSessionId: session.openwaSessionId,
            name: session.name,
            status: session.status as SessionState['status'],
            phoneNumber: session.phoneNumber,
            pushName: session.pushName,
            loading: false,
          }));

          // If connected — polling is complete!
          if (session.status === 'connected') {
            // Switch to slower heartbeat poll
            pollTimerRef.current = setTimeout(poll, CONNECTED_POLL_MS);
            return;
          }

          // If starting — try to get QR code
          if (session.status === 'starting') {
            try {
              const qr = await AgentSessionService.getQR(user!.id);
              if (qr?.qrCode && isMountedRef.current) {
                setState((s) => ({ ...s, qrCode: qr.qrCode }));
              }
            } catch {
              // QR not ready yet, continue polling
            }
          }
        }
      } catch (err) {
        // Network error, continue polling
        console.warn('[useAgentSession] Poll error:', err);
      }

      // Schedule next poll
      if (isMountedRef.current) {
        pollTimerRef.current = setTimeout(poll, POLL_INTERVAL_MS);
      }
    };

    // Start first poll immediately
    pollTimerRef.current = setTimeout(poll, 500);
  }, [user?.id]);

  /**
   * Start session — create if needed, then start, then begin polling.
   */
  const start = useCallback(async () => {
    if (!user?.id) return;
    setState((s) => ({ ...s, loading: true, error: null }));

    try {
      // Step 1: Ensure session exists (creates if needed)
      const session = await AgentSessionService.getOrCreateSession(user.id, user.name);
      if (!isMountedRef.current) return;

      setState((s) => ({
        ...s,
        id: session.id,
        openwaSessionId: session.openwaSessionId,
        name: session.name,
        status: 'starting',
        loading: false,
      }));

      // Step 2: Start the session in OpenWA
      await AgentSessionService.startSession(user.id);

      // Step 3: Begin continuous polling (THE FIX)
      startPolling();
    } catch (err) {
      if (!isMountedRef.current) return;

      // Handle "already started" — just refresh and poll
      const errMsg = err instanceof Error ? err.message : '';
      if (errMsg.toLowerCase().includes('already') || errMsg.toLowerCase().includes('started')) {
        // Session might already be running — just sync state
        await refresh();
        startPolling();
      } else {
        setState((s) => ({
          ...s,
          loading: false,
          error: err instanceof Error ? err.message : 'Failed to start',
        }));
      }
    }
  }, [user?.id, refresh, startPolling]);

  /**
   * Pause (stop) session.
   */
  const pause = useCallback(async () => {
    if (!user?.id) return;
    setState((s) => ({ ...s, loading: true }));

    // Stop polling
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }

    try {
      await AgentSessionService.pauseSession(user.id);
      if (!isMountedRef.current) return;

      setState((s) => ({
        ...s,
        status: 'stopped',
        qrCode: null,
        loading: false,
      }));
    } catch (err) {
      if (!isMountedRef.current) return;
      setState((s) => ({
        ...s,
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to pause',
      }));
    }
  }, [user?.id]);

  /**
   * Delete session.
   */
  const deleteSession = useCallback(async () => {
    if (!user?.id) return;
    setState((s) => ({ ...s, loading: true }));

    // Stop polling
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }

    try {
      await AgentSessionService.deleteSession(user.id);
      if (!isMountedRef.current) return;

      setState({
        id: null,
        openwaSessionId: null,
        name: '',
        status: null,
        phoneNumber: null,
        pushName: null,
        qrCode: null,
        loading: false,
        error: null,
      });
    } catch (err) {
      if (!isMountedRef.current) return;
      setState((s) => ({
        ...s,
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to delete',
      }));
    }
  }, [user?.id]);

  // Derive UI flags from state
  const isConnected = state.status === 'connected';
  const isStarting = state.status === 'starting';
  const hasSession = state.openwaSessionId !== null;

  return {
    ...state,
    isConnected,
    isStarting,
    hasSession,
    refresh,
    start,
    pause,
    delete: deleteSession,
  };
}
```

#### B. Fix `getLiveStatus` to Always Fetch Fresh Data

```typescript
// services/agent.session.service.ts — getLiveStatus fix
async getLiveStatus(agentId: string): Promise<AgentSession | null> {
  // 1. Always get from CRM DB first
  let session = await db.agentWhatsappSessions.findByAgentId(agentId);
  if (!session) return null;

  // 2. ALWAYS fetch fresh from OpenWA — never trust cached state
  try {
    const live = await SessionService.get(session.openwaSessionId);

    // 3. Sync if anything changed
    const needsUpdate =
      live.status !== session.status ||
      live.phone !== session.phoneNumber ||
      live.pushName !== session.pushName;

    if (needsUpdate) {
      await db.agentWhatsappSessions.update(session.id, {
        status: live.status,
        phoneNumber: live.phone || session.phoneNumber,
        pushName: live.pushName || session.pushName,
        connectedAt: live.connectedAt
          ? new Date(live.connectedAt)
          : live.status === 'connected'
            ? new Date()
            : session.connectedAt,
        lastActiveAt: live.lastActive
          ? new Date(live.lastActive)
          : new Date(),
      });

      // Re-fetch to get updated record
      session = await db.agentWhatsappSessions.findByAgentId(agentId);
    }
  } catch (err) {
    // OpenWA unreachable — return last known state from DB
    console.warn(
      `[AgentSession] OpenWA unreachable for ${session.openwaSessionId}:`,
      err
    );
  }

  return session;
}
```

#### C. Backend Route: Handle "Already Started" Gracefully

```typescript
// routes/whatsapp-session.routes.ts
/** POST /api/whatsapp/session/start */
router.post('/session/start', async (req, res) => {
  try {
    const session = await AgentSessionService.startSession(req.user.id);
    res.json(session);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';

    // If already started, return current live status instead of error
    if (msg.toLowerCase().includes('already') || msg.toLowerCase().includes('started')) {
      const live = await AgentSessionService.getLiveStatus(req.user.id);
      return res.json({
        ...live,
        _note: 'Session was already running',
      });
    }

    res.status(500).json({ error: msg || 'Failed to start' });
  }
});
```

### 1.3 Fix: SignInPage — Display Session Data Even When Stale

The page must show phone number and agent name from the DB even if OpenWA status is temporarily unreachable:

```tsx
// pages/whatsapp/SignInPage.tsx — KEY CHANGES
export function SignInPage() {
  const { user } = useAuth();
  const session = useAgentSession();  // Use the fixed hook

  // Auto-refresh every 30 seconds as backup (belt + suspenders)
  useEffect(() => {
    const interval = setInterval(() => {
      session.refresh(true); // silent refresh
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  // Status display with fallbacks
  const displayStatus = session.status || 'no_session';
  const displayPhone = session.phoneNumber || '—';
  const displayName = session.name || `agent-${user?.name || 'unknown'}`;

  // ... rest of component uses session.isConnected, session.isStarting, etc.
}
```

---

## PART 2 — ENHANCED MESSAGE TEMPLATES: All Media Types

### 2.1 Problem

Current templates only support **text**. The user needs templates for:
- **Text** messages with variables
- **Image** messages (product photos, flyers)
- **Video** messages (demos, tutorials)
- **Document** messages (PDFs, contracts)
- **Audio** messages (voice notes, greetings)

### 2.2 Architecture: Template Type System

Templates in OpenWA are per-session. The CRM should store template metadata locally and upload media to the CRM's storage when creating media templates.

```typescript
// types/template.types.ts
export type TemplateType = 'text' | 'image' | 'video' | 'document' | 'audio';

export interface TemplateBase {
  id: string;
  sessionId: string;
  name: string;
  type: TemplateType;
  caption?: string;           // Optional caption for all media types
  createdAt: string;
  updatedAt: string;
}

export interface TextTemplate extends TemplateBase {
  type: 'text';
  body: string;
  header?: string;
  footer?: string;
  variables: string[];        // Extracted {{variable}} names
}

export interface MediaTemplate extends TemplateBase {
  type: 'image' | 'video' | 'document' | 'audio';
  mediaUrl: string;           // URL to the stored media file
  mediaFileName: string;      // Original filename
  mediaMimeType: string;      // MIME type
  mediaSize?: number;         // File size in bytes
  thumbnailUrl?: string;      // For video — thumbnail preview
}

export type WhatsAppTemplate = TextTemplate | MediaTemplate;
```

### 2.3 Enhanced Template Service

```typescript
// services/template.service.ts
import { openwa } from './openwa.client';
import type { WhatsAppTemplate, TemplateType } from '../types/template.types';

const STORAGE_KEY = 'whatsapp_templates';

export const TemplateService = {
  // ─── CRUD Operations ───

  /** Get all templates for a session */
  async list(sessionId: string): Promise<WhatsAppTemplate[]> {
    // 1. Get text templates from OpenWA API
    const apiTemplates = await openwa.get<any[]>(`/sessions/${sessionId}/templates`);

    // 2. Get media templates from localStorage
    const localTemplates = this.getLocalTemplates(sessionId);

    // 3. Merge and normalize
    const textTemplates: WhatsAppTemplate[] = apiTemplates.map((t) => ({
      id: t.id,
      sessionId,
      name: t.name,
      type: 'text' as const,
      body: t.body,
      header: t.header,
      footer: t.footer,
      variables: this.extractVariables(t.body),
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    }));

    return [...textTemplates, ...localTemplates];
  },

  /** Create a text template (stored in OpenWA) */
  async createText(
    sessionId: string,
    name: string,
    body: string,
    header?: string,
    footer?: string
  ): Promise<WhatsAppTemplate> {
    const result = await openwa.post(`/sessions/${sessionId}/templates`, {
      name,
      body,
      header,
      footer,
    });

    return {
      id: result.id,
      sessionId,
      name: result.name,
      type: 'text',
      body: result.body,
      header: result.header,
      footer: result.footer,
      variables: this.extractVariables(result.body),
      createdAt: result.createdAt,
      updatedAt: result.updatedAt,
    };
  },

  /** Create a media template (stored locally with uploaded file) */
  async createMedia(
    sessionId: string,
    name: string,
    type: 'image' | 'video' | 'document' | 'audio',
    file: File,
    caption?: string
  ): Promise<WhatsAppTemplate> {
    // 1. Upload file to CRM storage and get public URL
    const uploadResult = await this.uploadMediaFile(file);

    const template: WhatsAppTemplate = {
      id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      sessionId,
      name,
      type,
      caption,
      mediaUrl: uploadResult.url,
      mediaFileName: file.name,
      mediaMimeType: file.type,
      mediaSize: file.size,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // 2. Save to localStorage
    this.saveLocalTemplate(template);

    return template;
  },

  /** Send a template to a recipient */
  async send(
    sessionId: string,
    template: WhatsAppTemplate,
    chatId: string,
    textVariables?: Record<string, string>
  ): Promise<{ messageId: string }> {
    const normalizedChatId = chatId.includes('@') ? chatId : `${chatId}@c.us`;

    switch (template.type) {
      case 'text': {
        const textTemplate = template as TextTemplate;
        const body = textVariables
          ? this.interpolate(textTemplate.body, textVariables)
          : textTemplate.body;

        return openwa.post(`/sessions/${sessionId}/messages/send-text`, {
          chatId: normalizedChatId,
          text: body,
        });
      }

      case 'image':
        return openwa.post(`/sessions/${sessionId}/messages/send-image`, {
          chatId: normalizedChatId,
          url: template.mediaUrl,
          caption: template.caption,
        });

      case 'video':
        return openwa.post(`/sessions/${sessionId}/messages/send-video`, {
          chatId: normalizedChatId,
          url: template.mediaUrl,
          caption: template.caption,
        });

      case 'document':
        return openwa.post(`/sessions/${sessionId}/messages/send-document`, {
          chatId: normalizedChatId,
          url: template.mediaUrl,
          filename: template.mediaFileName,
          caption: template.caption,
        });

      case 'audio':
        return openwa.post(`/sessions/${sessionId}/messages/send-audio`, {
          chatId: normalizedChatId,
          url: template.mediaUrl,
        });

      default:
        throw new Error(`Unknown template type: ${template.type}`);
    }
  },

  /** Delete a template */
  async delete(sessionId: string, template: WhatsAppTemplate): Promise<void> {
    if (template.type === 'text') {
      // Delete from OpenWA API
      await openwa.delete(`/sessions/${sessionId}/templates/${template.id}`);
    }
    // Delete from localStorage (applies to all types)
    this.removeLocalTemplate(sessionId, template.id);
  },

  // ─── Helpers ───

  extractVariables(body: string): string[] {
    const matches = body.match(/\{\{(\w+)\}\}/g);
    return matches ? [...new Set(matches.map((m) => m.slice(2, -2)))] : [];
  },

  interpolate(template: string, variables: Record<string, string>): string {
    return template.replace(/\{\{(\w+)\}\}/g, (_, key) => variables[key] ?? `{{${key}}}`);
  },

  /** Upload file to CRM's file storage — returns public URL */
  async uploadMediaFile(file: File): Promise<{ url: string }> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch('/api/upload', {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) throw new Error('Upload failed');
    return response.json();
  },

  // ─── localStorage Persistence ───

  getLocalTemplates(sessionId: string): WhatsAppTemplate[] {
    try {
      const raw = localStorage.getItem(`${STORAGE_KEY}_${sessionId}`);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  saveLocalTemplate(template: WhatsAppTemplate): void {
    const existing = this.getLocalTemplates(template.sessionId);
    const filtered = existing.filter((t) => t.id !== template.id);
    filtered.push(template);
    localStorage.setItem(
      `${STORAGE_KEY}_${template.sessionId}`,
      JSON.stringify(filtered)
    );
  },

  removeLocalTemplate(sessionId: string, templateId: string): void {
    const existing = this.getLocalTemplates(sessionId);
    const filtered = existing.filter((t) => t.id !== templateId);
    localStorage.setItem(`${STORAGE_KEY}_${sessionId}`, JSON.stringify(filtered));
  },
};
```

### 2.4 Enhanced Templates Page with Media Upload

```tsx
// pages/whatsapp/TemplatesPage.tsx — ENHANCED WITH MEDIA
import { useState, useEffect } from 'react';
import {
  FileText, Plus, Pencil, Trash2, X, Save,
  Image, Video, FileAudio, FileText as FileIcon,
  Upload, Loader2
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { TemplateService } from '../../services/template.service';
import type { WhatsAppTemplate, TemplateType } from '../../types/template.types';

const TYPE_CONFIG: Record<TemplateType, { label: string; icon: typeof Image; color: string }> = {
  text:     { label: 'Text',     icon: FileText, color: '#3b82f6' },
  image:    { label: 'Image',    icon: Image,    color: '#10b981' },
  video:    { label: 'Video',    icon: Video,    color: '#f59e0b' },
  document: { label: 'Document', icon: FileIcon, color: '#6366f1' },
  audio:    { label: 'Audio',    icon: FileAudio, color: '#ec4899' },
};

export function TemplatesPage() {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<WhatsAppTemplate | null>(null);

  // Form state
  const [formType, setFormType] = useState<TemplateType>('text');
  const [formName, setFormName] = useState('');
  const [formBody, setFormBody] = useState('');
  const [formHeader, setFormHeader] = useState('');
  const [formFooter, setFormFooter] = useState('');
  const [formCaption, setFormCaption] = useState('');
  const [formFile, setFormFile] = useState<File | null>(null);
  const [formPreview, setFormPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { loadTemplates(); }, [user.id]);

  const loadTemplates = async () => {
    try {
      const session = await AgentSessionService.getOrCreateSession(user.id, user.name);
      const list = await TemplateService.list(session.openwaSessionId);
      setTemplates(list);
    } catch {
      toast.error('Failed to load templates');
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormFile(file);

    // Generate preview
    const reader = new FileReader();
    reader.onloadend = () => setFormPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleCreate = async () => {
    if (!formName.trim()) { toast.error('Name is required'); return; }

    setSaving(true);
    try {
      const session = await AgentSessionService.getOrCreateSession(user.id, user.name);

      let newTemplate: WhatsAppTemplate;

      if (formType === 'text') {
        if (!formBody.trim()) { toast.error('Body is required'); return; }
        newTemplate = await TemplateService.createText(
          session.openwaSessionId, formName, formBody, formHeader, formFooter
        );
      } else {
        if (!formFile) { toast.error('File is required for media templates'); return; }
        newTemplate = await TemplateService.createMedia(
          session.openwaSessionId, formName, formType, formFile, formCaption
        );
      }

      toast.success('Template created');
      resetForm();
      await loadTemplates();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create');
    }
    setSaving(false);
  };

  const handleDelete = async (template: WhatsAppTemplate) => {
    if (!confirm(`Delete template "${template.name}"?`)) return;
    try {
      const session = await AgentSessionService.getOrCreateSession(user.id, user.name);
      await TemplateService.delete(session.openwaSessionId, template);
      toast.success('Template deleted');
      await loadTemplates();
    } catch {
      toast.error('Failed to delete');
    }
  };

  const resetForm = () => {
    setCreating(false);
    setEditing(null);
    setFormType('text');
    setFormName('');
    setFormBody('');
    setFormHeader('');
    setFormFooter('');
    setFormCaption('');
    setFormFile(null);
    setFormPreview(null);
  };

  const filtered = templates.filter((t) =>
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    (t.type === 'text' && t.body?.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="templates-page">
      <div className="page-header">
        <h1><FileText size={24} /> Message Templates</h1>
        <button className="btn-primary" onClick={() => { resetForm(); setCreating(true); }}>
          <Plus size={16} /> Create Template
        </button>
      </div>

      <input className="search-input" placeholder="Search templates..."
        value={search} onChange={(e) => setSearch(e.target.value)} />

      {/* ─── Create/Edit Form ─── */}
      {(creating || editing) && (
        <div className="template-form">
          <h3>{creating ? 'New Template' : 'Edit Template'}</h3>

          {/* Template Type Selector */}
          <div className="type-selector">
            {(Object.keys(TYPE_CONFIG) as TemplateType[]).map((type) => {
              const cfg = TYPE_CONFIG[type];
              const Icon = cfg.icon;
              return (
                <button
                  key={type}
                  className={`type-btn ${formType === type ? 'active' : ''}`}
                  onClick={() => setFormType(type)}
                  style={{ '--type-color': cfg.color } as React.CSSProperties}
                >
                  <Icon size={16} />
                  {cfg.label}
                </button>
              );
            })}
          </div>

          {/* Name */}
          <input placeholder="Template name (e.g., welcome-message)"
            value={formName} onChange={(e) => setFormName(e.target.value)} />

          {/* Text-specific fields */}
          {formType === 'text' && (
            <>
              <input placeholder="Header (optional)"
                value={formHeader} onChange={(e) => setFormHeader(e.target.value)} />
              <textarea placeholder="Body with {{variables}}..." rows={4}
                value={formBody} onChange={(e) => setFormBody(e.target.value)} />
              <input placeholder="Footer (optional)"
                value={formFooter} onChange={(e) => setFormFooter(e.target.value)} />
              <div className="variables-preview">
                Variables: {TemplateService.extractVariables(formBody).map(v =>
                  <span key={v} className="var-tag">{`{{${v}}}`}</span>
                )}
              </div>
            </>
          )}

          {/* Media-specific fields */}
          {formType !== 'text' && (
            <>
              <div className="file-upload">
                <label className="upload-btn">
                  <Upload size={16} />
                  {formFile ? 'Change File' : `Upload ${TYPE_CONFIG[formType].label}`}
                  <input type="file" accept={getAcceptTypes(formType)} hidden
                    onChange={handleFileSelect} />
                </label>
                {formFile && <span className="file-name">{formFile.name}</span>}
              </div>

              {/* Preview */}
              {formPreview && formType === 'image' && (
                <img src={formPreview} className="media-preview" alt="Preview" />
              )}
              {formPreview && formType === 'video' && (
                <video src={formPreview} className="media-preview" controls />
              )}
              {formPreview && formType === 'audio' && (
                <audio src={formPreview} className="media-preview" controls />
              )}

              {/* Caption (optional for all media) */}
              <input placeholder="Caption (optional)"
                value={formCaption} onChange={(e) => setFormCaption(e.target.value)} />
            </>
          )}

          <div className="form-actions">
            <button className="btn-primary" onClick={handleCreate} disabled={saving}>
              {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
              {creating ? 'Create' : 'Save'}
            </button>
            <button className="btn-ghost" onClick={resetForm}><X size={16} /> Cancel</button>
          </div>
        </div>
      )}

      {/* ─── Templates List ─── */}
      <div className="templates-list">
        {filtered.map((t) => {
          const cfg = TYPE_CONFIG[t.type];
          const Icon = cfg.icon;
          return (
            <div key={t.id} className={`template-card type-${t.type}`}>
              <div className="template-header">
                <div className="template-meta">
                  <Icon size={18} style={{ color: cfg.color }} />
                  <h4>{t.name}</h4>
                  <span className="type-badge" style={{ background: cfg.color + '20', color: cfg.color }}>
                    {cfg.label}
                  </span>
                </div>
                <div className="template-actions">
                  <button className="btn-icon btn-danger" onClick={() => handleDelete(t)}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              {/* Text preview */}
              {t.type === 'text' && (
                <>
                  {t.header && <div className="template-section header">{t.header}</div>}
                  <div className="template-section body">{t.body}</div>
                  {t.footer && <div className="template-section footer">{t.footer}</div>}
                  <div className="template-variables">
                    {t.variables?.map(v => <span key={v} className="var-tag">{`{{${v}}}`}</span>)}
                  </div>
                </>
              )}

              {/* Media preview */}
              {t.type !== 'text' && (
                <div className="media-info">
                  <span className="file-label">{t.mediaFileName}</span>
                  {t.caption && <span className="caption">{t.caption}</span>}
                </div>
              )}
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="empty-state">
            <FileText size={48} className="text-gray-300" />
            <p>No templates found</p>
          </div>
        )}
      </div>
    </div>
  );
}

function getAcceptTypes(type: TemplateType): string {
  switch (type) {
    case 'image': return 'image/*';
    case 'video': return 'video/*';
    case 'audio': return 'audio/*';
    case 'document': return '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip';
    default: return '*';
  }
}
```

### 2.5 Send Template Modal — Multi-Type Support

```tsx
// components/whatsapp/SendTemplateModal.tsx — ENHANCED
import { useState, useEffect } from 'react';
import { X, Send, Loader2, FileText, Image, Video, FileAudio, File } from 'lucide-react';
import { TemplateService } from '../../services/template.service';
import type { WhatsAppTemplate, TextTemplate } from '../../types/template.types';

interface Props {
  sessionId: string;
  recipients: Array<{ id: string; name: string; phone: string }>;
  onClose: () => void;
  onSent: () => void;
}

const TYPE_ICON: Record<string, typeof Image> = {
  text: FileText, image: Image, video: Video, document: File, audio: FileAudio,
};

export function SendTemplateModal({ sessionId, recipients, onClose, onSent }: Props) {
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [selected, setSelected] = useState<WhatsAppTemplate | null>(null);
  const [variables, setVariables] = useState<Record<string, string>>({});
  const [textPreview, setTextPreview] = useState('');
  const [sending, setSending] = useState(false);
  const [filterType, setFilterType] = useState<string>('all');

  useEffect(() => {
    TemplateService.list(sessionId).then(setTemplates);
  }, [sessionId]);

  useEffect(() => {
    if (selected?.type === 'text') {
      setTextPreview(TemplateService.interpolate(selected.body, variables));
    }
  }, [selected, variables]);

  const handleSend = async () => {
    setSending(true);
    const delays: number[] = [];

    try {
      for (let i = 0; i < recipients.length; i++) {
        const r = recipients[i];
        await TemplateService.send(sessionId, selected!, r.phone, variables);

        // Log to CRM
        await logMessageSend(r, selected!);

        // 2-second delay between recipients (except last)
        if (i < recipients.length - 1) {
          await new Promise((res) => setTimeout(res, 2000));
        }
      }
      toast.success(`Sent to ${recipients.length} recipient(s)`);
      onSent();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Send failed');
    }
    setSending(false);
  };

  const filtered = filterType === 'all'
    ? templates
    : templates.filter((t) => t.type === filterType);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3><Send size={18} /> Send WhatsApp Message</h3>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>

        <div className="recipients-summary">
          {recipients.length} recipient(s): {recipients.map((r) => r.name).join(', ')}
        </div>

        {/* Type Filter Tabs */}
        <div className="type-tabs">
          {['all', 'text', 'image', 'video', 'document', 'audio'].map((type) => (
            <button
              key={type}
              className={`tab ${filterType === type ? 'active' : ''}`}
              onClick={() => setFilterType(type)}
            >
              {type === 'all' ? 'All' : type.charAt(0).toUpperCase() + type.slice(1)}
            </button>
          ))}
        </div>

        {/* Template List */}
        <div className="template-select-list">
          {filtered.map((t) => {
            const Icon = TYPE_ICON[t.type] || File;
            return (
              <button
                key={t.id}
                className={`template-option ${selected?.id === t.id ? 'selected' : ''}`}
                onClick={() => {
                  setSelected(t);
                  // Pre-fill variables with recipient name
                  if (t.type === 'text') {
                    const vars: Record<string, string> = {};
                    t.variables?.forEach((v) => {
                      if (v === 'name' || v === 'customer_name') {
                        vars[v] = recipients[0]?.name || '';
                      }
                    });
                    setVariables(vars);
                  }
                }}
              >
                <Icon size={16} />
                <span className="template-name">{t.name}</span>
                <span className="type-badge">{t.type}</span>
              </button>
            );
          })}
        </div>

        {/* Variable Input (text templates only) */}
        {selected?.type === 'text' && (
          <div className="variables-section">
            <h4>Variables</h4>
            {selected.variables?.map((v) => (
              <div key={v} className="variable-input">
                <label>{`{{${v}}}`}</label>
                <input
                  value={variables[v] || ''}
                  onChange={(e) => setVariables((prev) => ({ ...prev, [v]: e.target.value }))}
                  placeholder={`Enter ${v}...`}
                />
              </div>
            ))}
            <div className="preview">
              <strong>Preview:</strong>
              <p>{textPreview}</p>
            </div>
          </div>
        )}

        {/* Media Preview */}
        {selected && selected.type !== 'text' && (
          <div className="media-preview-section">
            <h4>Media Preview</h4>
            {selected.type === 'image' && (
              <img src={selected.mediaUrl} alt={selected.name} className="preview-img" />
            )}
            {selected.type === 'video' && (
              <video src={selected.mediaUrl} controls className="preview-video" />
            )}
            {selected.type === 'audio' && (
              <audio src={selected.mediaUrl} controls />
            )}
            {selected.caption && <p className="caption">{selected.caption}</p>}
          </div>
        )}

        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button
            className="btn-primary"
            onClick={handleSend}
            disabled={!selected || sending}
          >
            {sending ? <Loader2 size={16} className="spin" /> : <Send size={16} />}
            Send to {recipients.length}
          </button>
        </div>
      </div>
    </div>
  );
}
```

---

## PART 3 — COMPLETE USE CASES TO IMPLEMENT

### 3.1 Module Overview Map

| Module | API File | Endpoints | CRM Integration |
|--------|----------|-----------|-----------------|
| **Sessions** | `sessions.md` | 15 endpoints | Per-agent session management |
| **Messages** | `messages.md` | 14 endpoints | All message types + bulk + reactions |
| **Templates** | `templates.md` | 5 endpoints | Multi-type template system |
| **Contacts** | `contacts.md` | 7 endpoints | WhatsApp status column + sync |
| **Webhooks** | `webhooks.md` | 9 endpoints | Real-time inbound message handling |
| **Groups** | `groups.md` | 10 endpoints | Team group management |
| **Labels** | `labels.md` | 5 endpoints | WhatsApp Business label sync |
| **Status** | `status.md` | 5 endpoints | WhatsApp Stories (Baileys only) |
| **Catalog** | `catalog.md` | 5 endpoints | Product catalog browsing |
| **Channels** | `channels.md` | 6 endpoints | Newsletter subscriptions |
| **Auth** | `auth.md` | 7 endpoints | API key management |
| **Audit** | `audit.md` | 1 endpoint | Security audit trail |
| **Statistics** | `statistics.md` | 3 endpoints | Analytics dashboard |
| **Infrastructure** | `infrastructure.md` | 12 endpoints | Server config + health |

### 3.2 Priority 1: Must Implement (Core CRM)

#### UC-1: Per-Agent Session Lifecycle

```
Agent opens WhatsApp tab
  → Load session from CRM DB
  → Fetch live status from OpenWA
  → Display: QR code (if starting) / Connected badge (if connected) / Stopped (if stopped)

Agent clicks "Start Session"
  → getOrCreateSession() — creates if none exists
  → POST /sessions/{id}/start
  → Begin 3-second polling loop
  → Fetch QR code when available
  → Detect "connected" status → update UI → show phone number

Agent clicks "Pause"
  → POST /sessions/{id}/stop
  → Stop polling
  → Update status to "stopped"

Agent clicks "Delete"
  → DELETE /sessions/{id}
  → Remove from CRM DB
  → Reset UI to "No Session"
```

#### UC-2: Real-Time Session State Sync (THE BUG FIX)

```
On page load:
  1. Fetch session from CRM DB (shows name, phone if cached)
  2. Fetch live status from OpenWA
  3. If mismatch → update DB + trigger re-render
  4. Start polling loop (3s interval)

Polling loop behavior:
  - If status === 'starting': try to fetch QR code
  - If status === 'connected': switch to 30s heartbeat
  - If status changed from last poll: update DB + trigger re-render
  - If error: log warning, keep polling with 5s backoff
```

#### UC-3: Send Text Message (Individual)

```
Agent types message in composer
  → Select recipient(s)
  → POST /sessions/{sessionId}/messages/send-text
  → Log to whatsapp_message_log
  → Show delivery status (sent → delivered → read)
```

#### UC-4: Send Template Message

```
Agent clicks "Templates" button
  → List templates: GET /sessions/{sessionId}/templates
  → Select template
  → Fill {{variables}} (pre-filled from CRM data)
  → Preview rendered message
  → POST /sessions/{sessionId}/messages/send-template
  → Log to message log
```

#### UC-5: Send Image/Video/Document/Audio

```
Agent clicks attach button
  → Select file type (image/video/document/audio)
  → Upload to CRM storage → get public URL
  → Add optional caption
  → POST /sessions/{sessionId}/messages/send-{type}
  → Show upload progress
  → Log to message log
```

#### UC-6: Bulk Send to Selected Contacts

```
Agent goes to WhatsApp / Clients or / Businesses
  → Select multiple rows via checkboxes
  → Click "Send WhatsApp" (appears when 1+ selected)
  → Choose template (text or media)
  → Fill variables
  → POST /sessions/{sessionId}/messages/send-bulk
  → Show progress bar with batch status
  → Poll GET /sessions/{sessionId}/messages/batch/{batchId}
  → Log each send to message log
```

#### UC-7: WhatsApp Status Column

```
For each row in Clients/Businesses table:
  → Extract phone number
  → Debounce 400ms
  → GET /sessions/{sessionId}/contacts/check/{number}
  → Cache result for 24 hours
  → Show: Green icon (registered) / Gray icon (not registered) / Spinner (checking)
```

#### UC-8: Inbound Message Handling (Webhooks)

```
OpenWA sends webhook to CRM
  → Verify HMAC-SHA256 signature
  → Parse event type:
    - message: Store in conversation table, notify agent
    - message.ack: Update delivery status (sent/delivered/read)
    - message.reaction: Store reaction
    - presence.update: Show "typing..." indicator
  → Update unread count badge
```

#### UC-9: Message History

```
Agent opens conversation
  → GET /sessions/{sessionId}/messages?chatId={id}&limit=50
  → Show conversation thread (newest at bottom)
  → Scroll to load more (pagination)
  → Show timestamps, read receipts, reactions
```

#### UC-10: Message Reactions

```
Agent hovers over a message
  → Emoji picker appears
  → Click emoji
  → POST /sessions/{sessionId}/messages/react
  → Show reaction below message
```

### 3.3 Priority 2: Should Implement (Enhanced CRM)

#### UC-11: Message Reply (Quoted Reply)

```
Agent clicks "Reply" on a message
  → Show quoted message preview above composer
  → Type reply
  → POST /sessions/{sessionId}/messages/reply
  → Display as threaded conversation
```

#### UC-12: Forward Message

```
Agent clicks "Forward" on a message
  → Select destination contact(s)
  → POST /sessions/{sessionId}/messages/forward
  → Show confirmation
```

#### UC-13: Delete Message

```
Agent clicks "Delete" on own message
  → Confirm dialog
  → POST /sessions/{sessionId}/messages/delete
  → Option: "Delete for everyone" or "Delete for me"
```

#### UC-14: Chat Management

```
GET /sessions/{sessionId}/chats — List active chats
GET /sessions/{sessionId}/chats/{chatId}/history — Fetch live history
POST /sessions/{sessionId}/chats/read — Mark as read
POST /sessions/{sessionId}/chats/unread — Mark as unread
POST /sessions/{sessionId}/chats/typing — Send typing indicator
```

#### UC-15: Contact Sync

```
GET /sessions/{sessionId}/contacts — Sync WhatsApp contacts
GET /sessions/{sessionId}/contacts/{id}/profile-picture — Display avatar
GET /sessions/{sessionId}/contacts/{id}/phone — Resolve phone number
POST /sessions/{sessionId}/contacts/{id}/block — Block contact
```

#### UC-16: Group Management

```
GET /sessions/{sessionId}/groups — List groups
POST /sessions/{sessionId}/groups — Create group from CRM team
POST /sessions/{sessionId}/groups/{id}/participants — Add members
DELETE /sessions/{sessionId}/groups/{id}/participants — Remove members
POST /sessions/{sessionId}/groups/{id}/participants/promote — Promote to admin
PUT /sessions/{sessionId}/groups/{id}/subject — Rename group
GET /sessions/{sessionId}/groups/{id}/invite-code — Get invite link
```

### 3.4 Priority 3: Nice to Have (Advanced)

#### UC-17: Labels (WhatsApp Business)

```
GET /sessions/{sessionId}/labels — List labels
GET /sessions/{sessionId}/labels/chat/{chatId} — Get chat labels
POST /sessions/{sessionId}/labels/chat/{chatId} — Apply label
DELETE /sessions/{sessionId}/labels/chat/{chatId}/{labelId} — Remove label
```

#### UC-18: Status/Stories (Baileys only)

```
GET /sessions/{sessionId}/status — View contact statuses
POST /sessions/{sessionId}/status/send-text — Post text status
POST /sessions/{sessionId}/status/send-image — Post image status
DELETE /sessions/{sessionId}/status/{statusId} — Delete own status
```

#### UC-19: Product Catalog

```
GET /sessions/{sessionId}/catalog — Get catalog info
GET /sessions/{sessionId}/catalog/products — List products
GET /sessions/{sessionId}/catalog/products/{id} — Product details
POST /sessions/{sessionId}/messages/send-product — Share product
POST /sessions/{sessionId}/messages/send-catalog — Send catalog link
```

#### UC-20: Analytics Dashboard

```
GET /api/stats/overview — Total messages, active sessions
GET /api/stats/messages?from=&to=&granularity= — Time series
GET /api/stats/sessions/{sessionId} — Per-agent stats
```

#### UC-21: Audit Trail

```
GET /api/audit?action=&sessionId=&limit= — Filterable audit log
Show: timestamp, agent, action, session, IP address
```

#### UC-22: API Key Management

```
POST /api/auth/api-keys — Create scoped API key
GET /api/auth/api-keys — List keys
DELETE /api/auth/api-keys/{id} — Revoke key
POST /api/auth/validate — Validate a key
```

#### UC-23: Webhook Configuration

```
POST /api/sessions/{sessionId}/webhooks — Create webhook
GET /api/sessions/{sessionId}/webhooks — List webhooks
POST /api/sessions/{sessionId}/webhooks/{id}/test — Test webhook
GET /api/webhooks/delivery-failures — Monitor failures
```

#### UC-24: Channels/Newsletters

```
GET /api/sessions/{sessionId}/channels — List subscriptions
GET /api/sessions/{sessionId}/channels/{id}/messages — Read updates
POST /api/sessions/{sessionId}/channels/subscribe — Subscribe
```

### 3.5 Priority 4: Infrastructure

#### UC-25: Health Monitoring

```
GET /api/health — Basic health check
GET /api/health/live — Liveness probe
GET /api/health/ready — Readiness (DB + storage)
GET /api/infra/health — Infrastructure status
```

#### UC-26: Server Management

```
GET /api/infra/status — Server status, memory, CPU
GET /api/infra/engines — Available engines
PUT /api/infra/config — Save configuration
POST /api/infra/restart — Restart server
GET /api/infra/export-data — Export for migration
POST /api/infra/import-data — Import data
```

#### UC-27: Plugin System

```
GET /api/plugins — List installed plugins
POST /api/plugins/install — Install from upload
POST /api/plugins/{id}/enable — Enable plugin
POST /api/plugins/{id}/disable — Disable plugin
PUT /api/plugins/{id}/config — Configure plugin
```

---

## PART 4 — DATABASE MIGRATIONS

### 4.1 Agent Sessions Table

```sql
CREATE TABLE IF NOT EXISTS agent_whatsapp_sessions (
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

CREATE UNIQUE INDEX idx_agent_sessions_agent_id ON agent_whatsapp_sessions(agent_id);
CREATE UNIQUE INDEX idx_agent_sessions_openwa_id ON agent_whatsapp_sessions(openwa_session_id);
CREATE INDEX idx_agent_sessions_status ON agent_whatsapp_sessions(status);
```

### 4.2 Message Log Table

```sql
CREATE TABLE IF NOT EXISTS whatsapp_message_log (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id            UUID NOT NULL REFERENCES users(id),
  session_id          UUID NOT NULL,
  recipient_type      VARCHAR(20) NOT NULL,
  recipient_id        UUID NOT NULL,
  recipient_phone     VARCHAR(20) NOT NULL,
  template_id         UUID,
  template_name       VARCHAR(100),
  message_type        VARCHAR(20) NOT NULL DEFAULT 'text',
  message_body        TEXT NOT NULL,
  status              VARCHAR(20) NOT NULL DEFAULT 'pending',
  openwa_message_id   VARCHAR(100),
  batch_id            VARCHAR(100),
  error_message       TEXT,
  sent_at             TIMESTAMPTZ,
  created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_msg_log_agent ON whatsapp_message_log(agent_id);
CREATE INDEX idx_msg_log_sent_at ON whatsapp_message_log(sent_at);
CREATE INDEX idx_msg_log_status ON whatsapp_message_log(status);
CREATE INDEX idx_msg_log_batch ON whatsapp_message_log(batch_id);
```

### 4.3 Conversations Table (for webhook messages)

```sql
CREATE TABLE IF NOT EXISTS whatsapp_conversations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id      UUID NOT NULL,
  chat_id         VARCHAR(100) NOT NULL,
  contact_name    VARCHAR(200),
  contact_phone   VARCHAR(20),
  last_message    TEXT,
  last_message_at TIMESTAMPTZ,
  unread_count    INTEGER DEFAULT 0,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_conv_session ON whatsapp_conversations(session_id);
CREATE INDEX idx_conv_chat ON whatsapp_conversations(chat_id);
CREATE UNIQUE INDEX idx_conv_session_chat ON whatsapp_conversations(session_id, chat_id);
```

### 4.4 Messages Table (for webhook messages)

```sql
CREATE TABLE IF NOT EXISTS whatsapp_messages (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES whatsapp_conversations(id),
  message_id      VARCHAR(100) NOT NULL,
  from_me         BOOLEAN NOT NULL DEFAULT false,
  type            VARCHAR(20) NOT NULL,
  text            TEXT,
  media_url       TEXT,
  status          VARCHAR(20) DEFAULT 'pending',
  timestamp       TIMESTAMPTZ NOT NULL,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_msg_conversation ON whatsapp_messages(conversation_id);
CREATE INDEX idx_msg_timestamp ON whatsapp_messages(timestamp);
```

---

## PART 5 — ENVIRONMENT VARIABLES

```env
# OpenWA API Configuration
OPENWA_BASE_URL=https://your-openwa-instance.com/api
OPENWA_API_KEY=owa_k1_your_admin_key

# Webhook
OPENWA_WEBHOOK_SECRET=your_hmac_secret
OPENWA_WEBHOOK_URL=https://your-crm.com/api/webhooks/whatsapp

# Rate Limiting
OPENWA_DEFAULT_DELAY_MS=2000
OPENWA_BULK_DELAY_MS=2000
OPENWA_MAX_BULK_SIZE=100

# File Upload (for media templates)
MAX_UPLOAD_SIZE=50mb
UPLOAD_PATH=./uploads/whatsapp
```

---

## PART 6 — SECURITY CHECKLIST

- [ ] API key stored server-side only, never exposed to frontend
- [ ] Every session action validates agent ownership via `agent_whatsapp_sessions` table
- [ ] `requireSessionOwnership` middleware on all send routes
- [ ] Rate limiting: 2s delay between bulk messages
- [ ] Phone numbers sanitized (strip non-numeric) before API calls
- [ ] Webhook signatures verified with HMAC-SHA256
- [ ] All sends logged to `whatsapp_message_log`
- [ ] QR codes only shown to authenticated session owner
- [ ] Sessions cleaned up when agent is deleted (ON DELETE CASCADE)
- [ ] File uploads validated (type, size, scanned for malware)
- [ ] Media URLs are internal-only or signed URLs
- [ ] CSP headers prevent XSS in message previews
