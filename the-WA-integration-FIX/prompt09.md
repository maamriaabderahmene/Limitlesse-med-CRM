# prompt09 — Fix client.whatsapp & businesses.whatsapp Send Pages

## Problem
Both pages have broken "send all message types" functionality. The likely causes:
- Sending to a phone number string directly instead of `<phone>@c.us` chatId
- Wrong media DTO shape (nested instead of flat)
- Calling wrong API endpoint or using wrong HTTP method
- Using a CRM internal route that itself calls OpenWA incorrectly

## Step 1 — Find and audit both pages

```bash
# Find the pages
find . -path "*/whatsapp*" -name "*.tsx" -o -path "*/whatsapp*" -name "*.ts" | grep -v node_modules
find . -name "*.tsx" | xargs grep -l "client.*whatsapp\|whatsapp.*client\|business.*whatsapp\|whatsapp.*business" | grep -v node_modules
```

Read each file and find:
1. How the target phone number / chatId is constructed
2. How each message type is sent (which function / API route)
3. The exact body shape being sent

---

## Step 2 — Fix chatId construction

Every send operation must use a properly formatted WhatsApp JID:

```typescript
// src/utils/phoneToChatId.ts
/**
 * Convert a phone number (any format) to a WhatsApp chatId JID.
 * For Algerian numbers: 05XXXXXXXX → 2135XXXXXXXX@c.us
 *
 * @param phone - Phone number in any format
 * @param defaultCountryCode - Country code to prepend if number starts with 0 (default: 213 for Algeria)
 */
export function phoneToChatId(phone: string, defaultCountryCode = '213'): string {
  if (!phone) throw new Error('Phone number is required');

  // Strip everything except digits
  const digits = phone.replace(/\D/g, '');

  if (!digits) throw new Error('No digits found in phone number');

  let normalized = digits;

  // If starts with 00 → international format, strip 00
  if (normalized.startsWith('00')) {
    normalized = normalized.slice(2);
  }
  // If starts with 0 → local format, prepend country code
  else if (normalized.startsWith('0')) {
    normalized = defaultCountryCode + normalized.slice(1);
  }
  // If already starts with country code, keep as-is

  return `${normalized}@c.us`;
}

// Examples:
// "0555123456"        → "213555123456@c.us"
// "+213 555 12 34 56" → "213555123456@c.us"
// "213555123456"      → "213555123456@c.us"
// "00213555123456"    → "213555123456@c.us"
```

---

## Step 3 — Replace the send functions in both pages

Both pages should delegate to `src/lib/openwa.ts` functions. Do not call OpenWA directly from page components.

Find any direct `fetch` calls to OpenWA or internal `/api/whatsapp/send*` routes and trace them to their root.

### Pattern to look for and fix

```tsx
// ❌ WRONG — multiple problems:
//   1. chatId is a raw phone number
//   2. media is nested
//   3. calling internal CRM route that might have its own bugs
const handleSendImage = async () => {
  const response = await fetch('/api/whatsapp/send', {
    method: 'POST',
    body: JSON.stringify({
      phone: clientPhone,           // ← not a JID
      type: 'image',
      image: { url: imageUrl },     // ← nested (wrong)
    })
  });
};

// ✅ CORRECT:
import { phoneToChatId } from '@/utils/phoneToChatId';
import { sendImage } from '@/lib/openwa';

const handleSendImage = async () => {
  const chatId = phoneToChatId(clientPhone);  // "213555...@c.us"
  await sendImage(
    process.env.NEXT_PUBLIC_OPENWA_SESSION_ID!,
    chatId,
    { url: imageUrl }               // flat DTO
  );
};
```

### All send types — correct implementations

```tsx
// src/components/whatsapp/QuickSendPanel.tsx
// A simpler send panel for pages that just need to send without full chat UI
'use client';
import { useState, useRef } from 'react';
import { phoneToChatId } from '@/utils/phoneToChatId';
import {
  sendText, sendImage, sendVideo, sendAudio, sendDocument,
} from '@/lib/openwa';

const SESSION_ID = process.env.NEXT_PUBLIC_OPENWA_SESSION_ID!;

interface QuickSendPanelProps {
  phone: string;    // raw phone number from the client/business record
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
            caption: caption.trim() || undefined,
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

      {/* Tab selector */}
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

      {/* Input fields per type */}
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
              placeholder={activeTab === 'document' ? 'Nom du fichier (optionnel)' : 'Légende (optionnel)'}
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

function toBase64(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res((r.result as string).split(',')[1]);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}
```

---

## Step 4 — Use QuickSendPanel or WhatsAppPopup in client/business pages

In `client.whatsapp` page:
```tsx
import { QuickSendPanel } from '@/components/whatsapp/QuickSendPanel';
// or for full chat experience:
import { WhatsAppPopup } from '@/components/whatsapp/WhatsAppPopup';

// In the page JSX, where the client's phone number is available:
<QuickSendPanel phone={client.phone} name={client.name} />
```

In `businesses.whatsapp` page:
```tsx
<QuickSendPanel phone={business.phone} name={business.name} />
```

If you want the full chat history (popup), use `WhatsAppPopup` from prompt08 instead of `QuickSendPanel`.

---

## Step 5 — Delete or fix broken internal API routes

If there are internal Next.js API routes like `/api/whatsapp/send` or `/api/messages/send` that themselves call OpenWA, check them for the same bugs and either:
- Fix them to use the `openwa.ts` client with correct DTO shape
- Delete them and call `openwa.ts` directly from the component

---

## Verification for each send type

Test each type after fixing (use the OpenWA Swagger UI at `https://whatsapp.mmpharma.dev/api/docs#/` to verify payloads):

| Type | Test |
|------|------|
| Text | Type and send — appears in WhatsApp |
| Image | Enter a public image URL → appears as image |
| Video | Enter a public .mp4 URL → appears as video |
| Audio | Enter a public .mp3/.ogg URL → appears as audio |
| Document | Enter a public .pdf URL → appears as document |
| File upload | Upload a local image file → appears in WhatsApp |

## Checklist
- [ ] `phoneToChatId()` utility created and used everywhere
- [ ] All sends use `chatId` in `<digits>@c.us` format (never raw phone number)
- [ ] Media DTO is flat (`{ chatId, url, caption }` — no nesting)
- [ ] `send-text` endpoint used for text (not a generic send route)
- [ ] `send-image` for images, `send-video` for video, `send-audio` for audio, `send-document` for documents
- [ ] File upload converts to base64 with correct `mimetype`
- [ ] `QuickSendPanel` or `WhatsAppPopup` used in client page
- [ ] `QuickSendPanel` or `WhatsAppPopup` used in business page
- [ ] All send errors show user-readable message (not raw JSON)
- [ ] After successful send, a success indicator appears