'use client';

import React from 'react';
import { Stack, IconButton, Tooltip, alpha } from '@mui/material';
import { Image, Video, Mic, FileText } from 'lucide-react';

export interface AttachmentPickerProps {
  onImage: () => void;
  onVideo: () => void;
  onDocument: () => void;
  onAudio: () => void;
  iconColor?: string;
  hoverColor?: string;
}

export default function AttachmentPicker({
  onImage, onVideo, onDocument, onAudio,
  iconColor = '#6b7280', hoverColor = '#9ca3af',
}: AttachmentPickerProps) {
  const buttons = [
    { tooltip: 'Send image', icon: Image, onClick: onImage, accept: 'image/*' },
    { tooltip: 'Send video', icon: Video, onClick: onVideo, accept: 'video/*' },
    { tooltip: 'Send document', icon: FileText, onClick: onDocument, accept: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.txt,.csv' },
    { tooltip: 'Send audio', icon: Mic, onClick: onAudio, accept: 'audio/*' },
  ];

  return (
    <Stack direction="row" spacing={0.5}>
      {buttons.map(({ tooltip, icon: Icon, onClick }) => (
        <Tooltip title={tooltip} key={tooltip}>
          <IconButton
            size="small"
            onClick={onClick}
            sx={{ color: iconColor, '&:hover': { color: hoverColor, bgcolor: alpha('#fff', 0.08) } }}
          >
            <Icon size={20} />
          </IconButton>
        </Tooltip>
      ))}
    </Stack>
  );
}
