'use client';

import { useState, useMemo } from 'react';
import {
  Box, Typography, TextField, FormControl, InputLabel, Select, MenuItem, SelectChangeEvent,
} from '@mui/material';
import { extractTemplateVars, interpolateTemplate } from '@/lib/utils/template';

interface TemplateEditorProps {
  value: string;
  onChange: (value: string) => void;
  category?: string;
  onCategoryChange?: (category: string) => void;
  header?: string;
  footer?: string;
  onHeaderChange?: (header: string) => void;
  onFooterChange?: (footer: string) => void;
  maxLength?: number;
}

const CATEGORIES = [
  { value: 'MARKETING', label: 'Marketing', color: 'primary' as const },
  { value: 'UTILITY', label: 'Utility', color: 'success' as const },
  { value: 'AUTHENTICATION', label: 'Authentication', color: 'warning' as const },
];

const HIGHLIGHT_STYLE = {
  position: 'absolute' as const,
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  px: 3,
  py: 1.5,
  fontFamily: 'inherit',
  fontSize: 'inherit',
  lineHeight: 'inherit',
  letterSpacing: 'inherit',
  whiteSpace: 'pre-wrap',
  wordWrap: 'break-word',
  overflow: 'auto',
  pointerEvents: 'none' as const,
  color: 'transparent',
  background: 'transparent',
};

export default function TemplateEditor({
  value,
  onChange,
  category,
  onCategoryChange,
  header,
  footer,
  onHeaderChange,
  onFooterChange,
  maxLength = 1024,
}: TemplateEditorProps) {
  const [previewVars, setPreviewVars] = useState<Record<string, string>>({});

  const vars = useMemo(() => extractTemplateVars(value), [value]);
  const charCount = value.length;

  const handlePreviewChange = (varName: string, varValue: string) => {
    setPreviewVars(prev => ({ ...prev, [varName]: varValue }));
  };

  const previewText = useMemo(() => {
    const parts = [];
    if (header) parts.push(header);
    if (value) parts.push(interpolateTemplate(value, previewVars));
    if (footer) parts.push(footer);
    return parts.join('\n\n');
  }, [header, value, footer, previewVars]);

  const highlightBody = useMemo(() => {
    if (!value) return '';
    const escaped = value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return escaped.replace(/\{\{(\w+)\}\}/g, '<span style="color: #2563eb; font-weight: 600;">{{$1}}</span>');
  }, [value]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {onHeaderChange && (
        <TextField
          size="small"
          label="Header"
          value={header}
          onChange={e => onHeaderChange(e.target.value)}
          fullWidth
          placeholder="Optional header text"
        />
      )}

      <Box sx={{ position: 'relative' }}>
        <Box
          sx={{
            ...HIGHLIGHT_STYLE,
            zIndex: 1,
            color: 'text.primary',
            border: '1px solid',
            borderColor: 'rgba(0, 0, 0, 0.23)',
            borderRadius: 1,
            bgcolor: 'background.paper',
          }}
          aria-hidden
        >
          <div dangerouslySetInnerHTML={{ __html: highlightBody || '' }} />
        </Box>
        <TextField
          multiline
          rows={5}
          label="Body"
          value={value}
          onChange={e => onChange(e.target.value)}
          fullWidth
          inputProps={{ maxLength }}
          helperText={`${charCount} / ${maxLength}`}
          placeholder="Message body — use {{variable}} for dynamic content"
          sx={{
            '& .MuiInputBase-root': {
              position: 'relative',
              zIndex: 2,
              '& fieldset': { borderColor: 'transparent' },
              '&:hover fieldset': { borderColor: 'transparent' },
              '&.Mui-focused fieldset': { borderColor: 'transparent' },
            },
            '& .MuiInputBase-input': {
              color: 'transparent',
              caretColor: 'text.primary',
              background: 'transparent',
            },
            '& .MuiInputBase-inputMultiline': {
              px: 3,
              py: 1.5,
            },
          }}
        />
      </Box>

      {onFooterChange && (
        <TextField
          size="small"
          label="Footer"
          value={footer}
          onChange={e => onFooterChange(e.target.value)}
          fullWidth
          placeholder="Optional footer text"
        />
      )}

      {onCategoryChange && (
        <FormControl size="small" fullWidth>
          <InputLabel>Category</InputLabel>
          <Select
            value={category || ''}
            label="Category"
            onChange={(e: SelectChangeEvent<string>) => onCategoryChange(e.target.value)}
          >
            {CATEGORIES.map(cat => (
              <MenuItem key={cat.value} value={cat.value}>
                {cat.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      )}

      {vars.length > 0 && (
        <Box sx={{ bgcolor: '#f0fdf4', borderRadius: 2, p: 2, border: '1px solid #bbf7d0' }}>
          <Typography variant="caption" fontWeight={600} color="success.dark" sx={{ display: 'block', mb: 1 }}>
            Variables detected
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {vars.map(v => (
              <TextField
                key={v}
                size="small"
                label={`{{${v}}}`}
                value={previewVars[v] || ''}
                onChange={e => handlePreviewChange(v, e.target.value)}
                fullWidth
                sx={{ fontFamily: 'monospace' }}
              />
            ))}
          </Box>

          <Box sx={{ mt: 2, p: 1.5, bgcolor: '#e8f4f8', borderRadius: 1.5, border: '1px solid #bae6fd' }}>
            <Typography variant="caption" fontWeight={600} sx={{ display: 'block', mb: 0.5 }}>
              Preview
            </Typography>
            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>
              {previewText || <span style={{ opacity: 0.5 }}>Enter variables above to preview</span>}
            </Typography>
          </Box>
        </Box>
      )}
    </Box>
  );
}

