'use client';
import { useState, useRef } from 'react';
import type { OWAMessage } from '@/lib/openwa';
import {
  sendText,
  sendImage,
  sendVideo,
  sendAudio,
  sendDocument,
  replyToMessage,
} from '@/lib/openwa';
import { useWhatsAppStore } from '@/stores/whatsappStore';

interface SendPanelProps {
  sessionId: string;
  chatId: string;
  replyTo?: OWAMessage | null;
  onClearReply?: () => void;
}

export function SendPanel({ sessionId, chatId, replyTo, onClearReply }: SendPanelProps) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [attachType, setAttachType] = useState<'image' | 'video' | 'audio' | 'document' | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const toBase64 = (file: File): Promise<string> =>
    new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res((r.result as string).split(',')[1]);
      r.onerror = rej;
      r.readAsDataURL(file);
    });

  const handleSendText = async () => {
    if (!text.trim()) return;
    setSending(true);
    try {
      if (replyTo) {
        await replyToMessage(sessionId, chatId, replyTo.id, text.trim());
        onClearReply?.();
      } else {
        await sendText(sessionId, chatId, text.trim());
      }
      setText('');
    } catch (err) {
      alert(`Envoi échoué: ${(err as Error).message}`);
    } finally {
      setSending(false);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !attachType) return;
    setSending(true);
    try {
      const base64 = await toBase64(file);
      const opts = { base64, mimetype: file.type, filename: file.name };

      switch (attachType) {
        case 'image':
          await sendImage(sessionId, chatId, opts);
          break;
        case 'video':
          await sendVideo(sessionId, chatId, opts);
          break;
        case 'audio':
          await sendAudio(sessionId, chatId, { ...opts, ptt: file.type === 'audio/ogg' });
          break;
        case 'document':
          await sendDocument(sessionId, chatId, opts);
          break;
      }
      setAttachType(null);
    } catch (err) {
      alert(`Envoi fichier échoué: ${(err as Error).message}`);
    } finally {
      setSending(false);
      e.target.value = '';
    }
  };

  return (
    <div className="send-panel">
      {replyTo && (
        <div className="reply-preview">
          <span className="reply-bar" />
          <div className="reply-content">
            <strong>{replyTo.fromMe ? 'Vous' : replyTo.contact?.pushName ?? replyTo.from}</strong>
            <p>{replyTo.body ?? '[Media]'}</p>
          </div>
          <button className="reply-clear" onClick={onClearReply}>✕</button>
        </div>
      )}

      <div className="send-row">
        <div className="attach-menu">
          <button className="attach-btn" title="Image" onClick={() => { setAttachType('image'); fileRef.current?.click(); }}>🖼️</button>
          <button className="attach-btn" title="Vidéo" onClick={() => { setAttachType('video'); fileRef.current?.click(); }}>🎬</button>
          <button className="attach-btn" title="Audio" onClick={() => { setAttachType('audio'); fileRef.current?.click(); }}>🎤</button>
          <button className="attach-btn" title="Document" onClick={() => { setAttachType('document'); fileRef.current?.click(); }}>📄</button>
          <input
            ref={fileRef}
            type="file"
            style={{ display: 'none' }}
            accept={
              attachType === 'image' ? 'image/*' :
              attachType === 'video' ? 'video/*' :
              attachType === 'audio' ? 'audio/*' :
              '*/*'
            }
            onChange={handleFileSelect}
          />
        </div>

        <textarea
          className="send-input"
          placeholder="Écrire un message…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSendText();
            }
          }}
          rows={1}
          disabled={sending}
        />

        <button
          className="send-btn"
          onClick={handleSendText}
          disabled={sending || !text.trim()}
        >
          {sending ? '⏳' : '➤'}
        </button>
      </div>
    </div>
  );
}
