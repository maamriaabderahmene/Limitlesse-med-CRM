'use client';

import { useState, useEffect, useRef } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography,
  TextField, Box, Chip, Stack, CircularProgress, Tabs, Tab,
} from '@mui/material';
import { Send, FileText, Image, Film, File, Music, MessageSquare } from 'lucide-react';
import { WhatsAppTemplate, TemplateType } from '@/types/whatsapp';

interface Recipient {
  id: string;
  name: string;
  phone: string;
}

interface SendTemplateModalProps {
  open: boolean;
  sessionId: string;
  recipients: Recipient[];
  contactType?: 'CLIENT' | 'BUSINESS';
  onClose: () => void;
  onSent: () => void;
}

type SendMode = 'text' | 'template' | 'media';

const typeIcons: Record<TemplateType, React.ElementType> = {
  text: FileText, image: Image, video: Film, document: File, audio: Music,
};

function interpolate(template: string, variables: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_match, key) =>
    variables[key] !== undefined ? variables[key] : _match
  );
}

function extractVars(body: string): string[] {
  const matches = body.match(/\{\{(\w+)\}\}/g);
  if (!matches) return [];
  return Array.from(new Set(matches.map((m) => m.slice(2, -2))));
}

export function SendTemplateModal({ open, sessionId: _sessionId, recipients, contactType = 'CLIENT', onClose, onSent }: SendTemplateModalProps) {
  const [mode, setMode] = useState<SendMode>('text');
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<WhatsAppTemplate | null>(null);
  const [typeFilter, setTypeFilter] = useState<TemplateType | 'all'>('all');
  const [variables, setVariables] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState('');
  const [sending, setSending] = useState(false);
  const [textMessage, setTextMessage] = useState('');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaType, setMediaType] = useState<'image' | 'video' | 'audio' | 'document'>('image');
  const [caption, setCaption] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) loadTemplates();
  }, [open]);

  const loadTemplates = async () => {
    try {
      const res = await fetch('/api/whatsapp/templates');
      const json = await res.json();
      if (json.success) setTemplates(json.data || []);
    } catch {
      console.warn('Failed to load templates');
    }
  };

  const handleSelect = (tmpl: WhatsAppTemplate) => {
    setSelectedTemplate(tmpl);
    const vars = extractVars(tmpl.body);
    const initial: Record<string, string> = {};
    vars.forEach((v) => { initial[v] = ''; });
    setVariables(initial);
    setPreview(tmpl.body);
  };

  const handleVarChange = (key: string, value: string) => {
    const next = { ...variables, [key]: value };
    setVariables(next);
    if (selectedTemplate) {
      setPreview(interpolate(selectedTemplate.body, next));
    }
  };

  const handleSend = async () => {
    setSending(true);
    try {
      if (mode === 'text') {
        if (!textMessage.trim()) return;
        // Queue text messages through the queue system
        const res = await fetch('/api/whatsapp/queue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            whatsappSessionId: _sessionId,
            contacts: recipients.map((r) => ({ id: r.id, name: r.name, phone: r.phone })),
            message: textMessage.trim(),
            contactType,
            campaignName: `Text - ${new Date().toLocaleDateString()}`,
          }),
        });
        const json = await res.json();
        if (!json.success) throw new Error(json.error || 'Failed to queue messages');
      } else if (mode === 'template') {
        if (!selectedTemplate) return;
        // For templates, interpolate variables per recipient and queue
        const contacts = recipients.map((r) => {
          const vars = { ...variables };
          Object.keys(vars).forEach((k) => {
            if ((k === 'name' || k === 'customer_name') && !vars[k]) {
              vars[k] = r.name;
            }
          });
          return { id: r.id, name: r.name, phone: r.phone };
        });
        // Use the interpolated message for all recipients (with per-recipient name substitution handled by backend or template vars)
        const finalMessage = interpolate(selectedTemplate.body, variables);
        const res = await fetch('/api/whatsapp/queue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            whatsappSessionId: _sessionId,
            contacts,
            message: finalMessage,
            templateId: selectedTemplate.id,
            templateName: selectedTemplate.name,
            contactType,
            campaignName: `Template: ${selectedTemplate.name}`,
          }),
        });
        const json = await res.json();
        if (!json.success) throw new Error(json.error || 'Failed to queue messages');
      } else if (mode === 'media') {
        // Media mode: still direct send (media requires Cloudinary upload, not queueable as text)
        if (!mediaFile) return;
        for (const recipient of recipients) {
          const signRes = await fetch('/api/upload');
          const signJson = await signRes.json();
          if (!signJson.success) throw new Error('Failed to get upload signature');
          const { signature: sig, timestamp: ts, folder, cloudName, apiKey } = signJson.data;

          const fd = new FormData();
          fd.append('file', mediaFile);
          fd.append('api_key', apiKey);
          fd.append('timestamp', ts.toString());
          fd.append('signature', sig);
          fd.append('folder', folder);

          const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`, {
            method: 'POST', body: fd,
          });
          const uploadData = await uploadRes.json();
          if (!uploadData.secure_url) throw new Error('Cloudinary upload failed');

          await fetch('/api/whatsapp/send', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              type: mediaType,
              to: recipient.phone,
              mediaUrl: uploadData.secure_url,
              caption: caption || undefined,
              filename: mediaFile.name,
              fileName: mediaFile.name,
            }),
          });
          await new Promise((r) => setTimeout(r, 1000));
        }
      }
      onSent();
    } catch {
      console.warn('Some messages failed to queue/send');
    }
    setSending(false);
  };

  const filteredTemplates = typeFilter === 'all'
    ? templates
    : templates.filter((t) => t.type === typeFilter);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Send Message</DialogTitle>
      <DialogContent>
        <Stack spacing={2} pt={1}>
          <Typography variant="body2" color="text.secondary">
            Sending to {recipients.length} recipient(s)
          </Typography>

          <Tabs value={mode} onChange={(_, v) => setMode(v as SendMode)} sx={{ minHeight: 36, '& .MuiTab-root': { minHeight: 36, py: 0.5 } }}>
            <Tab label="Text" value="text" icon={<MessageSquare size={14} />} iconPosition="start" />
            <Tab label="Template" value="template" icon={<FileText size={14} />} iconPosition="start" />
            <Tab label="Media" value="media" icon={<Image size={14} />} iconPosition="start" />
          </Tabs>

          {mode === 'text' && (
            <TextField
              size="small" label="Message" value={textMessage}
              onChange={(e) => setTextMessage(e.target.value)}
              multiline rows={4} fullWidth placeholder="Type your message here..."
            />
          )}

          {mode === 'template' && (
            <>
              <Tabs
                value={typeFilter}
                onChange={(_, v) => setTypeFilter(v as TemplateType | 'all')}
                sx={{ minHeight: 36, '& .MuiTab-root': { minHeight: 36, py: 0.5 } }}
              >
                <Tab label="All" value="all" />
                <Tab label="Text" value="text" icon={<FileText size={14} />} iconPosition="start" />
                <Tab label="Image" value="image" icon={<Image size={14} />} iconPosition="start" />
                <Tab label="Video" value="video" icon={<Film size={14} />} iconPosition="start" />
                <Tab label="Document" value="document" icon={<File size={14} />} iconPosition="start" />
                <Tab label="Audio" value="audio" icon={<Music size={14} />} iconPosition="start" />
              </Tabs>

              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, maxHeight: 160, overflow: 'auto' }}>
                {filteredTemplates.length === 0 && (
                  <Typography variant="body2" color="text.disabled" sx={{ p: 2, width: '100%', textAlign: 'center' }}>
                    No templates match this type
                  </Typography>
                )}
                {filteredTemplates.map((tmpl) => {
                  const Icon = typeIcons[tmpl.type] || FileText;
                  return (
                    <Chip
                      key={tmpl.id}
                      icon={<Icon size={14} />}
                      label={tmpl.name}
                      onClick={() => handleSelect(tmpl)}
                      variant={selectedTemplate?.id === tmpl.id ? 'filled' : 'outlined'}
                      color={selectedTemplate?.id === tmpl.id ? 'primary' : 'default'}
                      sx={{ cursor: 'pointer' }}
                    />
                  );
                })}
              </Box>

              {selectedTemplate && selectedTemplate.type === 'text' && extractVars(selectedTemplate.body).length > 0 && (
                <Stack spacing={1.5}>
                  <Typography variant="subtitle2">Variables</Typography>
                  {extractVars(selectedTemplate.body).map((key) => (
                    <TextField
                      key={key} size="small" label={`{{${key}}}`}
                      value={variables[key] || ''}
                      onChange={(e) => handleVarChange(key, e.target.value)} fullWidth
                    />
                  ))}
                </Stack>
              )}

              {selectedTemplate && (
                <Box sx={{ p: 1.5, bgcolor: 'grey.50', borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>Preview</Typography>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', mt: 0.5 }}>{preview}</Typography>
                  {selectedTemplate.type !== 'text' && (
                    <Typography variant="caption" color="text.disabled" sx={{ mt: 0.5, display: 'block' }}>
                      + {selectedTemplate.type} attachment
                    </Typography>
                  )}
                </Box>
              )}
            </>
          )}

          {mode === 'media' && (
            <Stack spacing={2}>
              <Stack direction="row" spacing={1}>
                {(['image', 'video', 'audio', 'document'] as const).map((type) => (
                  <Chip
                    key={type}
                    label={type.charAt(0).toUpperCase() + type.slice(1)}
                    onClick={() => setMediaType(type)}
                    variant={mediaType === type ? 'filled' : 'outlined'}
                    color={mediaType === type ? 'primary' : 'default'}
                    sx={{ cursor: 'pointer', textTransform: 'capitalize' }}
                  />
                ))}
              </Stack>

              <Button variant="outlined" onClick={() => fileInputRef.current?.click()}>
                {mediaFile ? mediaFile.name : 'Choose file'}
              </Button>
              <input
                ref={fileInputRef}
                type="file" hidden
                accept={
                  mediaType === 'image' ? 'image/*' :
                  mediaType === 'video' ? 'video/*' :
                  mediaType === 'audio' ? 'audio/*' :
                  '.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv'
                }
                onChange={(e) => e.target.files?.[0] && setMediaFile(e.target.files[0])}
              />

              <TextField
                size="small" label="Caption (optional)" value={caption}
                onChange={(e) => setCaption(e.target.value)} multiline rows={2} fullWidth
              />
            </Stack>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained" color="success"
          startIcon={sending ? <CircularProgress size={16} /> : <Send size={16} />}
          onClick={handleSend}
          disabled={
            sending ||
            (mode === 'text' && !textMessage.trim()) ||
            (mode === 'template' && !selectedTemplate) ||
            (mode === 'media' && !mediaFile)
          }
        >
          {sending ? 'Queuing...' : mode === 'media' ? `Send to ${recipients.length}` : `Queue ${recipients.length} message(s)`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}