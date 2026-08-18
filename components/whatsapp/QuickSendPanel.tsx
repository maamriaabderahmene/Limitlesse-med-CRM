'use client';
import { useState, useRef } from 'react';
import { phoneToChatId } from '@/utils/phoneToChatId';
import {
  sendText, sendImage, sendVideo, sendAudio, sendDocument,
} from '@/lib/openwa';

const SESSION_ID = process.env.NEXT_PUBLIC_OPENWA_SESSION_ID!;

interface QuickSendPanelProps {
  phone: string;
  name?: string;
}

export function QuickSendPanel({ phone, name }: QuickSendPanelProps) {
  const [activeTab, setActiveTab] = useState<'text' | 'image' | 'video' | 'audio' | 'document'>('text');
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<'ok' | 'error' | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const chatId = phoneToChatId(phone);

  const toBase64 = (file: File): Promise<string> =>
    new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res((r.result as string).split(',')[1]);
      r.onerror = rej;
      r.readAsDataURL(file);
    });

  const handleSend = async () => {
    setSending(true);
    setResult(null);
    try {
      switch (activeTab) {
        case 'text':
          if (!text.trim()) throw new Error('Texte vide');
          await sendText(SESSION_ID, chatId, text.trim());
          setText('');
          break;

        case 'image':
          if (!url.trim()) throw new Error("URL de l'image manquante");
          await sendImage(SESSION_ID, chatId, { url: url.trim(), caption: caption.trim() || undefined });
          setUrl(''); setCaption('');
          break;

        case 'video':
          if (!url.trim()) throw new Error('URL de la vidéo manquante');
          await sendVideo(SESSION_ID, chatId, { url: url.trim(), caption: caption.trim() || undefined });
          setUrl(''); setCaption('');
          break;

        case 'audio':
          if (!url.trim()) throw new Error('URL audio manquante');
          await sendAudio(SESSION_ID, chatId, { url: url.trim() });
          setUrl('');
          break;

        case 'document':
          if (!url.trim()) throw new Error('URL du document manquante');
          await sendDocument(SESSION_ID, chatId, {
            url: url.trim(),
            filename: caption.trim() || undefined,
          });
          setUrl(''); setCaption('');
          break;
      }
      setResult('ok');
    } catch (err) {
      console.error('Send error:', err);
      setResult('error');
      alert(`Erreur: ${(err as Error).message}`);
    } finally {
      setSending(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSending(true);
    try {
      const base64 = await toBase64(file);
      const opts = { base64, mimetype: file.type, filename: file.name };
      switch (activeTab) {
        case 'image':   await sendImage(SESSION_ID, chatId, opts); break;
        case 'video':   await sendVideo(SESSION_ID, chatId, opts); break;
        case 'audio':   await sendAudio(SESSION_ID, chatId, { ...opts, ptt: false }); break;
        case 'document': await sendDocument(SESSION_ID, chatId, opts); break;
      }
      setResult('ok');
    } catch (err) {
      setResult('error');
      alert(`Erreur upload: ${(err as Error).message}`);
    } finally {
      setSending(false);
      e.target.value = '';
    }
  };

  return (
    <div className="quick-send-panel">
      <h4>WhatsApp → {name ?? phone}</h4>
      <p className="quick-send-jid">JID: {chatId}</p>

      <div className="quick-send-tabs">
        {(['text', 'image', 'video', 'audio', 'document'] as const).map((t) => (
          <button
            key={t}
            className={`tab-btn ${activeTab === t ? 'tab-btn--active' : ''}`}
            onClick={() => setActiveTab(t)}
          >
            {{ text: '💬', image: '🖼️', video: '🎬', audio: '🎤', document: '📄' }[t]}
            {' '}{t}
          </button>
        ))}
      </div>

      {activeTab === 'text' && (
        <textarea
          rows={4}
          placeholder="Votre message…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="send-textarea"
        />
      )}

      {activeTab !== 'text' && (
        <>
          <input
            type="url"
            placeholder="URL du fichier (https://…)"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="send-input"
          />
          {activeTab !== 'audio' && (
            <input
              type="text"
              placeholder={activeTab === 'document' ? 'Nom du fichier' : 'Légende'}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="send-input"
            />
          )}
          <div className="or-divider">— ou —</div>
          <input
            ref={fileRef}
            type="file"
            style={{ display: 'none' }}
            accept={
              activeTab === 'image' ? 'image/*' :
              activeTab === 'video' ? 'video/*' :
              activeTab === 'audio' ? 'audio/*' : '*/*'
            }
            onChange={handleFileUpload}
          />
          <button className="upload-btn" onClick={() => fileRef.current?.click()}>
            📁 Choisir un fichier local
          </button>
        </>
      )}

      <button
        className="send-btn send-btn--primary"
        onClick={handleSend}
        disabled={sending}
      >
        {sending ? '⏳ Envoi en cours…' : '➤ Envoyer'}
      </button>

      {result === 'ok' && <p className="send-success">✅ Message envoyé</p>}
      {result === 'error' && <p className="send-error">❌ Échec de l'envoi</p>}
    </div>
  );
}
