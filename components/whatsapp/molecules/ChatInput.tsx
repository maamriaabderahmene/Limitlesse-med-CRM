'use client';

import { useRef } from 'react';
import { Box, Stack, TextField, IconButton, alpha } from '@mui/material';
import { Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import AttachmentPicker from './AttachmentPicker';
import { EmojiPicker } from '../atoms/EmojiPicker';

export interface ChatInputProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onFileSend: (file: File) => void;
  sendingMedia: boolean;
  disabled?: boolean;
}

export default function ChatInput({ value, onChange, onSend, onFileSend, sendingMedia, disabled }: ChatInputProps) {
  const { t } = useTranslation();
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const handleFile = (_ref: React.RefObject<HTMLInputElement | null>) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) onFileSend(f);
    e.target.value = '';
  };

  return (
    <Box sx={{ px: 2, py: 1.25, borderTop: '1px solid', borderColor: alpha('#fff', 0.06), bgcolor: '#1a1d23' }}>
      <Stack direction="row" spacing={1} alignItems="center">
        <AttachmentPicker
          onImage={() => imageInputRef.current?.click()}
          onVideo={() => videoInputRef.current?.click()}
          onDocument={() => docInputRef.current?.click()}
          onAudio={() => audioInputRef.current?.click()}
        />
        <EmojiPicker onSelect={(emoji: string) => onChange(value + emoji)} />
        <input ref={imageInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFile(imageInputRef)} />
        <input ref={videoInputRef} type="file" accept="video/*" style={{ display: 'none' }} onChange={handleFile(videoInputRef)} />
        <input ref={docInputRef} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.txt,.csv" style={{ display: 'none' }} onChange={handleFile(docInputRef)} />
        <input ref={audioInputRef} type="file" accept="audio/*" style={{ display: 'none' }} onChange={handleFile(audioInputRef)} />
        <TextField
          fullWidth size="small"
          placeholder={sendingMedia ? 'Uploading...' : (t('whatsapp.typeMessage') || 'Type a message...')}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSend(); } }}
          disabled={sendingMedia || disabled}
          multiline maxRows={4}
          sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3, bgcolor: alpha('#fff', 0.04), border: '1px solid', borderColor: alpha('#fff', 0.08), color: '#e2e8f0', fontSize: 13, '& fieldset': { border: 'none' } } }}
        />
        <IconButton
          onClick={onSend}
          disabled={!value.trim() || sendingMedia || disabled}
          sx={{
            width: 38, height: 38,
            bgcolor: value.trim() ? '#2563eb' : alpha('#fff', 0.06),
            color: value.trim() ? '#fff' : alpha('#fff', 0.25),
            borderRadius: 1.5,
          }}
        >
          <Send size={18} />
        </IconButton>
      </Stack>
    </Box>
  );
}
