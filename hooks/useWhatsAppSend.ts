'use client';

import { useState, useCallback } from 'react';
import { UploadService, UploadResult, UploadFileType } from '@/lib/services/upload.service';

export type MessageTarget = {
  id: string;
  name: string;
  phone: string;
};

export interface SendOptions {
  text?: string;
  mediaType?: UploadFileType;
  mediaUrl?: string;
  caption?: string;
  fileName?: string;
  templateName?: string;
  variables?: Record<string, string>;
  recipientType?: string;
  recipientId?: string;
}

export interface UseWhatsAppSendReturn {
  sending: boolean;
  error: string | null;
  send: (phone: string, options: SendOptions) => Promise<boolean>;
  sendBulk: (recipients: MessageTarget[], options: SendOptions) => Promise<{ success: number; failed: number }>;
  detectFileType: (file: File) => UploadFileType;
  uploadAndSend: (phone: string, file: File, caption?: string) => Promise<boolean>;
}

export function useWhatsAppSend(): UseWhatsAppSendReturn {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = useCallback(async (phone: string, options: SendOptions): Promise<boolean> => {
    setSending(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {
        recipientPhone: phone.replace(/\D/g, ''),
      };

      if (options.mediaType && options.mediaUrl) {
        body.mediaType = options.mediaType;
        body.mediaUrl = options.mediaUrl;
        body.caption = options.caption || '';
        body.fileName = options.fileName || '';
      } else if (options.templateName) {
        body.templateName = options.templateName;
        body.variables = options.variables || {};
      } else if (options.text) {
        body.message = options.text;
      } else {
        throw new Error('No message content provided');
      }

      if (options.recipientType) body.recipientType = options.recipientType;
      if (options.recipientId) body.recipientId = options.recipientId;

      const res = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message || 'Send failed');
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Send failed';
      setError(message);
      return false;
    } finally {
      setSending(false);
    }
  }, []);

  const sendBulk = useCallback(async (
    recipients: MessageTarget[],
    options: SendOptions
  ): Promise<{ success: number; failed: number }> => {
    let success = 0;
    let failed = 0;
    for (const recipient of recipients) {
      const ok = await send(recipient.phone, {
        ...options,
        recipientType: 'client',
        recipientId: recipient.id,
      });
      if (ok) success++;
      else failed++;
      await new Promise((r) => setTimeout(r, 1000));
    }
    return { success, failed };
  }, [send]);

  const detectFileType = useCallback((file: File): UploadFileType => {
    return UploadService.detectFileType(file.type);
  }, []);

  const uploadAndSend = useCallback(async (phone: string, file: File, caption?: string): Promise<boolean> => {
    setSending(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const uploadRes = await fetch('/api/upload', { method: 'POST', body: formData });
      const uploadJson = await uploadRes.json();
      if (!uploadJson.success) throw new Error('Upload failed');

      const mediaType = UploadService.detectFileType(file.type);
      return send(phone, {
        mediaType,
        mediaUrl: uploadJson.data.url,
        caption: caption || '',
        fileName: file.name,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload and send failed';
      setError(message);
      return false;
    } finally {
      setSending(false);
    }
  }, [send]);

  return { sending, error, send, sendBulk, detectFileType, uploadAndSend };
}
