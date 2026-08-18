import { WhatsAppTemplate, TextTemplate, TemplateCreateInput, SendResult, MediaTemplate } from '@/types/whatsapp';
import { WhatsAppMessageStatus } from '@/types';
import { AgentSessionService } from './agent.session.service';
import { MessageService } from './openwa.messages';

const LOCAL_TEMPLATES_KEY = 'biztrack_wa_templates';

function getLocalTemplates(): WhatsAppTemplate[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_TEMPLATES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalTemplates(templates: WhatsAppTemplate[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(LOCAL_TEMPLATES_KEY, JSON.stringify(templates));
}

function generateId(): string {
  return `tmpl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export const TemplateService = {
  async list(agentId: string): Promise<WhatsAppTemplate[]> {
    try {
      const session = await AgentSessionService.getLiveStatus(agentId);
      if (session?.status === 'connected') {
        const remote = await fetch(`/api/whatsapp/templates`).then(r => r.json());
        if (remote.success && Array.isArray(remote.data)) {
          return remote.data as WhatsAppTemplate[];
        }
      }
    } catch {
      // fall through to local
    }
    return getLocalTemplates();
  },

  async create(input: TemplateCreateInput): Promise<WhatsAppTemplate> {
    const createdAt = new Date().toISOString();
    const base = {
      id: generateId(),
      name: input.name,
      body: input.body,
      createdAt,
      updatedAt: createdAt,
    };
    const template: WhatsAppTemplate = input.type === 'text'
      ? { ...base, type: 'text' as const, header: input.header, footer: input.footer }
      : { ...base, type: input.type as 'image' | 'video' | 'document' | 'audio',
          mediaUrl: input.mediaUrl || '', mediaFileName: input.mediaFileName, caption: input.caption };

    if (input.type !== 'text' && input.mediaUrl) {
      try {
        const formData = new FormData();
        const response = await fetch(input.mediaUrl);
        const blob = await response.blob();
        formData.append('file', blob, input.mediaFileName || 'media');
        const uploadRes = await fetch('/api/upload', { method: 'POST', body: formData });
        const uploadJson = await uploadRes.json();
        if (uploadJson.success && uploadJson.data?.url) {
          (template as MediaTemplate).mediaUrl = uploadJson.data.url;
        }
      } catch {
        console.warn('[TemplateService] Media upload failed, using original URL');
      }
    }

    const templates = getLocalTemplates();
    templates.push(template);
    saveLocalTemplates(templates);

    return template;
  },

  async update(id: string, updates: Partial<TemplateCreateInput>): Promise<WhatsAppTemplate> {
    const templates = getLocalTemplates();
    const index = templates.findIndex(t => t.id === id);
    if (index === -1) throw new Error('Template not found');

    const existing = templates[index];
    const name = updates.name ?? existing.name;
    const body = updates.body ?? existing.body;
    const updatedAt = new Date().toISOString();
    const base = { id: existing.id, name, body, updatedAt, createdAt: existing.createdAt };

    let updated: WhatsAppTemplate;
    if (existing.type === 'text') {
      updated = {
        ...base,
        type: 'text' as const,
        header: updates.header ?? (existing as TextTemplate).header,
        footer: updates.footer ?? (existing as TextTemplate).footer,
      };
    } else {
      const media = existing as MediaTemplate;
      updated = {
        ...base,
        type: existing.type,
        mediaUrl: updates.mediaUrl ?? media.mediaUrl,
        mediaFileName: updates.mediaFileName ?? media.mediaFileName,
        caption: updates.caption ?? media.caption,
      };
    }

    templates[index] = updated;
    saveLocalTemplates(templates);
    return updated;
  },

  async delete(id: string): Promise<void> {
    const templates = getLocalTemplates();
    const filtered = templates.filter(t => t.id !== id);
    if (filtered.length === templates.length) throw new Error('Template not found');
    saveLocalTemplates(filtered);
  },

  async send(
    agentId: string,
    template: WhatsAppTemplate,
    variables: Record<string, string>,
    recipientPhone: string
  ): Promise<SendResult> {
    const session = await AgentSessionService.getLiveStatus(agentId);
    if (!session || session.status !== 'connected') {
      return { success: false, error: 'No active WhatsApp session' };
    }

    const owns = await AgentSessionService.validateOwnership(agentId, session.openwaSessionId);
    if (!owns) {
      return { success: false, error: 'Session ownership mismatch' };
    }

    try {
      let result: unknown = {};

      switch (template.type) {
        case 'text': {
          const body = interpolate(template.body, variables);
          let text = body;
          if (template.header) text = `${interpolate(template.header, variables)}\n\n${text}`;
          if (template.footer) text = `${text}\n\n${interpolate(template.footer, variables)}`;
          result = await MessageService.sendText(session.openwaSessionId, recipientPhone, text);
          break;
        }
        case 'image':
          result = await MessageService.sendImage(
            session.openwaSessionId,
            recipientPhone,
            template.mediaUrl,
            template.caption || undefined
          );
          break;
        case 'video':
          result = await MessageService.sendVideo(
            session.openwaSessionId,
            recipientPhone,
            template.mediaUrl,
            template.caption || undefined
          );
          break;
        case 'document':
          result = await MessageService.sendDocument(
            session.openwaSessionId,
            recipientPhone,
            template.mediaUrl,
            template.mediaFileName || 'document',
            template.caption || undefined
          );
          break;
        case 'audio':
          result = await MessageService.sendAudio(session.openwaSessionId, recipientPhone, template.mediaUrl);
          break;
      }

      const logMsgId = result && typeof result === 'object' && 'messageId' in result ? String((result as Record<string, unknown>).messageId) : undefined;
      await AgentSessionService.logMessage({
        agentId,
        sessionId: session.openwaSessionId,
        recipientType: 'client',
        recipientId: 'unknown',
        recipientPhone,
        templateName: template.name,
        templateId: template.id,
        messageBody: template.body,
        status: 'sent' as WhatsAppMessageStatus,
        ...(logMsgId ? { openwaMessageId: logMsgId } : {}),
      });

      return { success: true, messageId: logMsgId };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Send failed' };
    }
  },
};

function interpolate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_match, key) =>
    vars[key] !== undefined ? vars[key] : _match
  );
}

export function extractVariables(body: string): string[] {
  const matches = body.match(/\{\{(\w+)\}\}/g);
  if (!matches) return [];
  return Array.from(new Set(matches.map(m => m.slice(2, -2))));
}
