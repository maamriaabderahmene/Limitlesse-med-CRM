'use client';

import { useState, useEffect, useRef } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography,
  TextField, Box, Chip, Stack, CircularProgress, Tabs, Tab, Alert,
} from '@mui/material';
import { Clock, FileText, Image, Film, File, Music, MessageSquare, ExternalLink } from 'lucide-react';
import { WhatsAppTemplate, TemplateType } from '@/types/whatsapp';
import Link from 'next/link';

interface Recipient {
  id: string;
  name: string;
  phone: string;
}

interface SendTemplateModalProps {
  open: boolean;
  sessionId: string;
  /** The MongoDB _id of the AgentWhatsAppSession to queue messages for */
  whatsappSessionDbId: string;
  recipients: Recipient[];
  contactType: 'CLIENT' | 'BUSINESS';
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

export function SendTemplateModal({
  open,
  sessionId: _sessionId,
  whatsappSessionDbId,
  recipients,
  contactType,
  onClose,
  onSent,
}: SendTemplateModalProps) {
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

  // Queue result state
  const [queueResult, setQueueResult] = useState<{
    success: boolean;
    count?: number;
    campaignId?: string;
    error?: string;
  } | null>(null);

  useEffect(() => {
    if (open) {
      loadTemplates();
      setQueueResult(null);
    }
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

  const handleAddToQueue = async () => {
    setSending(true);
    setQueueResult(null);

    try {
      let message = '';
      let messageType: string = 'text';
      let templateId: string | undefined;
      let templateName: string | undefined;
      let templateVars: Record<string, string> | undefined;
      let mediaUrl: string | undefined;
      let mediaCaption: string | undefined;
      let mediaFilename: string | undefined;

      if (mode === 'text') {
        if (!textMessage.trim()) return;
        message = textMessage.trim();
        messageType = 'text';
      } else if (mode === 'template') {
        if (!selectedTemplate) return;
        message = interpolate(selectedTemplate.body, variables);
        messageType = 'template';
        templateId = selectedTemplate.id;
        templateName = selectedTemplate.name;
        templateVars = variables;
      } else if (mode === 'media') {
        if (!mediaFile) return;

        // Upload to Cloudinary first (same as existing behavior)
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

        message = caption || `${mediaType} attachment`;
        messageType = mediaType;
        mediaUrl = uploadData.secure_url;
        mediaCaption = caption || undefined;
        mediaFilename = mediaFile.name;
      }

      // Build contacts array
      const contacts = recipients.map((r) => ({
        contactId: r.id,
        contactName: r.name,
        phone: r.phone,
      }));

      // Add to queue via API
      const res = await fetch('/api/whatsapp/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          whatsappSessionId: whatsappSessionDbId,
          contactType,
          contacts,
          message,
          messageType,
          ...(templateId ? { templateId } : {}),
          ...(templateName ? { templateName } : {}),
          ...(templateVars ? { templateVars } : {}),
          ...(mediaUrl ? { mediaUrl } : {}),
          ...(mediaCaption ? { mediaCaption } : {}),
          ...(mediaFilename ? { mediaFilename } : {}),
        }),
      });

      const json = await res.json();

      if (json.success) {
        setQueueResult({
          success: true,
          count: json.data.count,
          campaignId: json.data.campaignId,
        });
      } else {
        setQueueResult({
          success: false,
          error: json.error?.message || 'Failed to add messages to queue',
        });
      }
    } catch (err) {
      setQueueResult({
        success: false,
        error: err instanceof Error ? err.message : 'Failed to add messages to queue',
      });
    }
    setSending(false);
  };

  const handleClose = () => {
    if (queueResult?.success) {
      onSent();
    }
    setQueueResult(null);
    onClose();
  };

  const filteredTemplates = typeFilter === 'all'
    ? templates
    : templates.filter((t) => t.type === typeFilter);

  // Show success/error state
  if (queueResult) {
    return (
      <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle>{queueResult.success ? 'Messages Queued' : 'Queue Error'}</DialogTitle>
        <DialogContent>
          {queueResult.success ? (
            <Stack spacing={2} pt={1}>
              <Alert severity="success" icon={<Clock size={20} />}>
                <Typography variant="body1" fontWeight={600}>
                  {queueResult.count} message{queueResult.count !== 1 ? 's' : ''} added to queue
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  Messages will be sent automatically with random delays between 30–40 seconds.
                </Typography>
              </Alert>
              <Button
                component={Link}
                href="/whatsapp/queue"
                variant="outlined"
                startIcon={<ExternalLink size={16} />}
                sx={{ alignSelf: 'flex-start' }}
              >
                View Queue
              </Button>
            </Stack>
          ) : (
            <Alert severity="error" sx={{ mt: 1 }}>
              {queueResult.error}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>
            {queueResult.success ? 'Done' : 'Close'}
          </Button>
        </DialogActions>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Queue Messages</DialogTitle>
      <DialogContent>
        <Stack spacing={2} pt={1}>
          <Typography variant="body2" color="text.secondary">
            Adding {recipients.length} recipient(s) to queue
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
          startIcon={sending ? <CircularProgress size={16} /> : <Clock size={16} />}
          onClick={handleAddToQueue}
          disabled={
            sending ||
            (mode === 'text' && !textMessage.trim()) ||
            (mode === 'template' && !selectedTemplate) ||
            (mode === 'media' && !mediaFile)
          }
        >
          {sending ? 'Adding...' : `Add ${recipients.length} to Queue`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}