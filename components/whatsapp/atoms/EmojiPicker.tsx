'use client';

import { Box, alpha } from '@mui/material';
import { useEmojiPicker, EMOJI_CATEGORIES } from '@/hooks/useEmojiPicker';

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
}

export function EmojiPicker({ onSelect }: EmojiPickerProps) {
  const { open, category, setCategory, ref, toggle, close } = useEmojiPicker();

  return (
    <Box ref={ref} sx={{ position: 'relative' }}>
      <Box
        onClick={toggle}
        sx={{ cursor: 'pointer', color: '#94a3b8', display: 'flex', alignItems: 'center', fontSize: 18, lineHeight: 1, px: 0.5, '&:hover': { color: '#e2e8f0' } }}
      >
        😊
      </Box>

      {open && (
        <Box
          sx={{
            position: 'absolute', bottom: 44, left: 0, zIndex: 1000,
            width: 320, height: 320, overflow: 'hidden',
            bgcolor: '#1e293b', border: '1px solid', borderColor: alpha('#fff', 0.1),
            borderRadius: 2, boxShadow: 4, display: 'flex', flexDirection: 'column',
          }}
        >
          <Box sx={{ display: 'flex', gap: 0.25, px: 1, py: 0.5, borderBottom: '1px solid', borderColor: alpha('#fff', 0.06), overflow: 'auto' }}>
            {EMOJI_CATEGORIES.map((cat, i) => (
              <Box
                key={cat.name}
                onClick={() => setCategory(i)}
                sx={{
                  cursor: 'pointer', px: 0.75, py: 0.25, borderRadius: 1, fontSize: 16,
                  bgcolor: i === category ? alpha('#2563eb', 0.2) : 'transparent',
                  '&:hover': { bgcolor: alpha('#fff', 0.06) },
                }}
                title={cat.name}
              >
                {cat.emojis[0]}
              </Box>
            ))}
          </Box>

          <Box sx={{ flex: 1, overflow: 'auto', p: 0.75, display: 'flex', flexWrap: 'wrap', gap: 0.5, alignContent: 'flex-start' }}>
            {EMOJI_CATEGORIES[category].emojis.map((emoji) => (
              <Box
                key={emoji}
                onClick={() => { onSelect(emoji); close(); }}
                sx={{
                  cursor: 'pointer', fontSize: 22, lineHeight: 1, p: 0.5, borderRadius: 1,
                  '&:hover': { bgcolor: alpha('#fff', 0.08) },
                }}
              >
                {emoji}
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Box>
  );
}
