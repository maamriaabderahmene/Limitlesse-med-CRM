'use client';

import { useState, useCallback, useEffect } from 'react';
import { Box, IconButton, Typography, alpha } from '@mui/material';
import { X, ChevronLeft, ChevronRight, Download } from 'lucide-react';

interface MediaItem {
  url: string;
  caption?: string | null;
  messageType: string;
  fileName?: string | null;
}

interface MediaLightboxProps {
  items: MediaItem[];
  initialIndex?: number;
  onClose: () => void;
}

export default function MediaLightbox({ items, initialIndex = 0, onClose }: MediaLightboxProps) {
  const [index, setIndex] = useState(initialIndex);
  const current = items[index];

  const goNext = useCallback(() => {
    if (index < items.length - 1) setIndex(index + 1);
  }, [index, items.length]);

  const goPrev = useCallback(() => {
    if (index > 0) setIndex(index - 1);
  }, [index]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, goNext, goPrev]);

  if (!current) return null;

  return (
    <Box
      onClick={onClose}
      sx={{
        position: 'fixed', inset: 0, zIndex: 9999,
        bgcolor: 'rgba(0,0,0,0.92)',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      }}
    >
      <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 2, py: 1.5, zIndex: 1 }}>
        <Typography sx={{ color: alpha('#fff', 0.7), fontSize: 13 }}>
          {index + 1} / {items.length}
        </Typography>
        <IconButton onClick={onClose} sx={{ color: '#fff' }}><X size={24} /></IconButton>
      </Box>

      {items.length > 1 && index > 0 && (
        <IconButton
          onClick={(e) => { e.stopPropagation(); goPrev(); }}
          sx={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: '#fff', bgcolor: alpha('#000', 0.4), '&:hover': { bgcolor: alpha('#000', 0.6) } }}
        >
          <ChevronLeft size={32} />
        </IconButton>
      )}

      {items.length > 1 && index < items.length - 1 && (
        <IconButton
          onClick={(e) => { e.stopPropagation(); goNext(); }}
          sx={{ position: 'absolute', right: 16, top: '50%', transform: 'translateY(-50%)', color: '#fff', bgcolor: alpha('#000', 0.4), '&:hover': { bgcolor: alpha('#000', 0.6) } }}
        >
          <ChevronRight size={32} />
        </IconButton>
      )}

      <Box
        onClick={(e) => e.stopPropagation()}
        sx={{ maxWidth: '90vw', maxHeight: '85vh', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}
      >
        {current.messageType === 'video' ? (
          <Box component="video" src={current.url} controls autoPlay sx={{ maxWidth: '90vw', maxHeight: '75vh', borderRadius: 1 }} />
        ) : current.messageType === 'audio' ? (
          <Box sx={{ p: 4, textAlign: 'center' }}>
            <Box component="audio" src={current.url} controls sx={{ width: 400, maxWidth: '80vw' }} />
          </Box>
        ) : (
          <Box
            component="img"
            src={current.url}
            alt={current.caption || ''}
            sx={{ maxWidth: '90vw', maxHeight: '75vh', objectFit: 'contain', borderRadius: 1 }}
          />
        )}

        {current.caption && (
          <Typography sx={{ color: alpha('#fff', 0.8), fontSize: 14, textAlign: 'center', maxWidth: '80vw' }}>
            {current.caption}
          </Typography>
        )}

        <IconButton
          component="a"
          href={current.url}
          target="_blank"
          download={current.fileName || 'media'}
          sx={{ color: alpha('#fff', 0.6), '&:hover': { color: '#fff' } }}
        >
          <Download size={20} />
        </IconButton>
      </Box>
    </Box>
  );
}
