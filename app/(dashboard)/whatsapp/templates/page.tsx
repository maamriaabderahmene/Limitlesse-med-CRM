'use client';

import { useState } from 'react';
import {
  Box, Typography, Button, TextField, Paper, Stack, IconButton, Chip, Alert,
  Dialog, DialogTitle, DialogContent, DialogActions, Select, MenuItem,
  FormControl, InputLabel, Avatar, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip,
} from '@mui/material';
import { Plus, Pencil, Trash2, X, Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTemplates } from '@/hooks/useTemplates';
import { WhatsAppTemplate, TemplateType } from '@/types/whatsapp';

const typeMeta: Record<TemplateType, { label: string; gradient: string; icon: string; chipColor: 'success' | 'warning' | 'info' | 'error' | 'default' }> = {
  text:     { label: 'Text',     gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', icon: '💬', chipColor: 'default' },
  image:    { label: 'Image',    gradient: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)', icon: '🖼️', chipColor: 'success' },
  video:    { label: 'Video',    gradient: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)', icon: '🎬', chipColor: 'warning' },
  document: { label: 'Document', gradient: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)', icon: '📄', chipColor: 'info' },
  audio:    { label: 'Audio',    gradient: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)', icon: '🎵', chipColor: 'error' },
};

function extractVariables(body: string): string[] {
  const matches = body.match(/\{\{(\w+)\}\}/g);
  if (!matches) return [];
  return Array.from(new Set(matches.map((m) => m.slice(2, -2))));
}

function TemplateBubblePreview({ template }: { template: WhatsAppTemplate }) {
  const vars = template.type === 'text' ? extractVariables(template.body) : [];
  const meta = typeMeta[template.type];

  return (
    <Box sx={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-start',
      maxWidth: 320,
    }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
        <Avatar sx={{ width: 28, height: 28, bgcolor: '#075e54', fontSize: 14 }}>L</Avatar>
        <Typography variant="caption" fontWeight={600} color="text.secondary">Limitlesse Med Bot</Typography>
        <Typography variant="caption" color="text.disabled">• just now</Typography>
      </Box>
      <Box sx={{
        bgcolor: '#dcf8c6',
        color: '#111',
        borderRadius: '0 12px 12px 12px',
        px: 2,
        py: 1.25,
        maxWidth: '100%',
        boxShadow: '0 1px 2px rgba(0,0,0,0.08)',
        position: 'relative',
      }}>
        {template.type === 'text' && template.header && (
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.25 }}>{template.header}</Typography>
        )}
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
          {template.body.length > 160 ? template.body.slice(0, 160) + '…' : template.body}
        </Typography>
        {template.type === 'text' && template.footer && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, opacity: 0.7 }}>{template.footer}</Typography>
        )}
        {template.type !== 'text' && (template as any).mediaUrl && (
          <Box sx={{ mt: 0.75 }}>
            {template.type === 'image' ? (
              <Box component="img" src={(template as any).mediaUrl} alt="" sx={{ maxWidth: '100%', maxHeight: 160, borderRadius: 1, display: 'block' }} />
            ) : (
              <Chip icon={<span>{meta.icon}</span>} label={(template as any).mediaFileName || meta.label} size="small" sx={{ bgcolor: 'rgba(0,0,0,0.06)' }} />
            )}
            {(template as any).caption && <Typography variant="caption" sx={{ display: 'block', mt: 0.5 }}>{(template as any).caption}</Typography>}
          </Box>
        )}
        {vars.length > 0 && (
          <Box sx={{ mt: 0.75, display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
            {vars.map((v) => (
              <Chip key={v} label={`{{${v}}}`} size="small" sx={{ height: 20, fontSize: 10, fontFamily: 'monospace', bgcolor: 'rgba(0,0,0,0.06)' }} />
            ))}
          </Box>
        )}
      </Box>
    </Box>
  );
}

export default function TemplatesPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TemplateType | 'all'>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WhatsAppTemplate | null>(null);
  const [formData, setFormData] = useState({
    name: '', type: 'text' as TemplateType, body: '', header: '', footer: '',
    mediaUrl: '', mediaFileName: '', caption: '',
  });
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [previewTemplate, setPreviewTemplate] = useState<WhatsAppTemplate | null>(null);

  const { templates, createTemplate, updateTemplate, deleteTemplate } = useTemplates();

  const mappedTemplates: WhatsAppTemplate[] = templates.map((t: any) => ({
    ...t,
    type: t.type || 'text',
  }));

  const openCreate = () => {
    setEditing(null);
    setFormData({ name: '', type: 'text', body: '', header: '', footer: '', mediaUrl: '', mediaFileName: '', caption: '' });
    setFile(null);
    setFormOpen(true);
  };

  const openEdit = (template: WhatsAppTemplate) => {
    setEditing(template);
    setFormData({
      name: template.name,
      type: template.type,
      body: template.body,
      header: template.type === 'text' ? (template as any).header || '' : '',
      footer: template.type === 'text' ? (template as any).footer || '' : '',
      mediaUrl: template.type !== 'text' ? (template as any).mediaUrl || '' : '',
      mediaFileName: template.type !== 'text' ? (template as any).mediaFileName || '' : '',
      caption: template.type !== 'text' ? (template as any).caption || '' : '',
    });
    setFile(null);
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!formData.name || !formData.body) {
      setError('Name and body are required');
      return;
    }
    try {
      const payload: any = { ...formData };
      delete payload.mediaUrl;
      delete payload.mediaFileName;
      delete payload.caption;
      if (payload.type !== 'text' && file) {
        const uploadFormData = new FormData();
        uploadFormData.append('file', file);
        const uploadRes = await fetch('/api/upload', { method: 'POST', body: uploadFormData });
        const uploadJson = await uploadRes.json();
        if (uploadJson.success && uploadJson.data?.url) {
          payload.mediaUrl = uploadJson.data.url;
          payload.mediaFileName = file.name;
        }
      }

      if (editing) {
        await updateTemplate({ id: editing.id, data: payload });
      } else {
        await createTemplate(payload);
      }
      setFormOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('whatsapp.confirmDeleteTemplate'))) return;
    try {
      await deleteTemplate(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const filtered = mappedTemplates.filter((t) => {
    if (typeFilter !== 'all' && t.type !== typeFilter) return false;
    const q = search.toLowerCase();
    return t.name.toLowerCase().includes(q) || t.body.toLowerCase().includes(q);
  });

  return (
    <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto' }}>
      <Paper sx={{ p: 3, mb: 3, borderRadius: 3, background: 'linear-gradient(135deg, #0f2027 0%, #203a43 50%, #2c5364 100%)', color: '#fff' }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Box>
            <Typography variant="h5" fontWeight={700} letterSpacing={-0.5}>
              {t('whatsapp.templates')}
            </Typography>
            <Typography variant="body2" sx={{ opacity: 0.7, mt: 0.5 }}>
              {templates.length} template{templates.length !== 1 ? 's' : ''} — reusable message templates for campaigns & automation
            </Typography>
          </Box>
          <Button
            variant="contained"
            onClick={openCreate}
            startIcon={<Plus size={18} />}
            sx={{
              bgcolor: '#25D366', color: '#fff', fontWeight: 600, borderRadius: 2,
              textTransform: 'none', px: 3, height: 44,
              '&:hover': { bgcolor: '#1ebe5d' },
            }}
          >
            {t('whatsapp.createTemplate')}
          </Button>
        </Stack>
      </Paper>

      {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}

      <Stack direction="row" spacing={2} mb={3} alignItems="center" flexWrap="wrap" useFlexGap>
        <TextField
          size="small"
          placeholder="Search templates…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{
            minWidth: 260,
            '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: 'background.paper' },
          }}
        />
        <Stack direction="row" spacing={0.5}>
          {(['all', 'text', 'image', 'video', 'document', 'audio'] as const).map((type) => (
            <Chip
              key={type}
              label={type === 'all' ? 'All' : typeMeta[type].label}
              icon={type !== 'all' ? <span>{typeMeta[type].icon}</span> : undefined}
              onClick={() => setTypeFilter(type)}
              variant={typeFilter === type ? 'filled' : 'outlined'}
              sx={{
                fontWeight: 500, borderRadius: 1.5, cursor: 'pointer',
                bgcolor: typeFilter === type ? (type === 'all' ? 'primary.main' : undefined) : undefined,
                color: typeFilter === type ? '#fff' : undefined,
                '& .MuiChip-icon': { fontSize: 14, mr: -0.25 },
              }}
            />
          ))}
        </Stack>
      </Stack>

      {filtered.length === 0 ? (
        <Paper sx={{ p: 6, textAlign: 'center', borderRadius: 3 }} variant="outlined">
          <Box sx={{ fontSize: 64, mb: 1 }}>💬</Box>
          <Typography variant="h6" fontWeight={600}>{t('whatsapp.noTemplates')}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
            {t('whatsapp.noTemplatesHint')}
          </Typography>
          <Button variant="contained" onClick={openCreate} startIcon={<Plus size={16} />} sx={{ borderRadius: 2, textTransform: 'none' }}>
            {t('whatsapp.createTemplate')}
          </Button>
        </Paper>
      ) : (
        <TableContainer component={Paper} sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: 'background.default' }}>
                <TableCell sx={{ fontWeight: 700 }}>Name</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Body</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Variables</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Category</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Usage</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.map((template) => {
                const meta = typeMeta[template.type];
                const vars = extractVariables(template.body);
                const usageCount = (template as any).usageCount ?? 0;
                return (
                  <TableRow
                    key={template.id}
                    hover
                    sx={{ '&:last-child td, &:last-child th': { border: 0 } }}
                  >
                    <TableCell>
                      <Stack direction="row" alignItems="center" spacing={1.5}>
                        <Box sx={{ width: 4, height: 32, borderRadius: 2, background: meta.gradient }} />
                        <Box>
                          <Typography variant="body2" fontWeight={600}>{template.name}</Typography>
                          <Chip
                            icon={<span>{meta.icon}</span>}
                            label={meta.label}
                            size="small"
                            color={meta.chipColor}
                            variant="outlined"
                            sx={{ mt: 0.25, height: 20, fontSize: 10, '& .MuiChip-icon': { fontSize: 12, ml: 0.25 } }}
                          />
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Tooltip title={template.body} arrow placement="top-start">
                        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
                          {template.body}
                        </Typography>
                      </Tooltip>
                    </TableCell>
                    <TableCell>
                      {vars.length > 0 ? (
                        <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap">
                          {vars.slice(0, 3).map((v) => (
                            <Chip key={v} label={v} size="small" variant="outlined" sx={{ height: 20, fontSize: 10, fontFamily: 'monospace' }} />
                          ))}
                          {vars.length > 3 && (
                            <Typography variant="caption" color="text.disabled">+{vars.length - 3}</Typography>
                          )}
                        </Stack>
                      ) : (
                        <Typography variant="caption" color="text.disabled">—</Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip label={(template as any).category || 'UTILITY'} size="small" variant="outlined" sx={{ height: 22, fontSize: 11 }} />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={500}>{usageCount}</Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <Tooltip title="Preview">
                          <IconButton size="small" onClick={() => setPreviewTemplate(template)} sx={{ color: 'text.secondary' }}>
                            <Pencil size={16} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Edit">
                          <IconButton size="small" onClick={() => openEdit(template)} sx={{ color: 'text.secondary' }}>
                            <Pencil size={16} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton size="small" onClick={() => handleDelete(template.id)} sx={{ color: 'error.main' }}>
                            <Trash2 size={16} />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog open={formOpen} onClose={() => setFormOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ pb: 1 }}>
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <Avatar sx={{ width: 36, height: 36, bgcolor: '#25D366', fontSize: 18 }}>
              {editing ? <Pencil size={18} /> : <Plus size={18} />}
            </Avatar>
            <Box>
              <Typography variant="h6" fontWeight={700}>{editing ? t('whatsapp.editTemplate') : t('whatsapp.createTemplate')}</Typography>
              <Typography variant="caption" color="text.secondary">{editing ? 'Update template content' : 'Design a reusable message'}</Typography>
            </Box>
          </Stack>
        </DialogTitle>
        <DialogContent dividers sx={{ pt: 2 }}>
          <Stack spacing={2.5}>
            <FormControl size="small" fullWidth>
              <InputLabel>{t('whatsapp.templateType')}</InputLabel>
              <Select
                value={formData.type}
                label={t('whatsapp.templateType')}
                onChange={(e) => setFormData({ ...formData, type: e.target.value as TemplateType, header: '', footer: '', mediaUrl: '', mediaFileName: '', caption: '' })}
                sx={{ borderRadius: 2 }}
              >
                {(['text', 'image', 'video', 'document', 'audio'] as TemplateType[]).map((type) => (
                  <MenuItem key={type} value={type}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <span>{typeMeta[type].icon}</span>
                      <span>{typeMeta[type].label}</span>
                    </Stack>
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <TextField
              size="small"
              label={t('whatsapp.templateName')}
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              fullWidth
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />

            {formData.type === 'text' && (
              <>
                <TextField
                  size="small"
                  label={t('whatsapp.templateHeader')}
                  value={formData.header}
                  onChange={(e) => setFormData({ ...formData, header: e.target.value })}
                  fullWidth
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  placeholder="Optional bold header text"
                />
                <TextField
                  size="small"
                  label={t('whatsapp.templateFooter')}
                  value={formData.footer}
                  onChange={(e) => setFormData({ ...formData, footer: e.target.value })}
                  fullWidth
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  placeholder="Optional footer text"
                />
              </>
            )}

            {formData.type !== 'text' && (
              <>
                <Button variant="outlined" component="label" sx={{ borderRadius: 2, textTransform: 'none', height: 44, borderStyle: 'dashed' }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <span>📎</span>
                    <span>{file ? file.name : 'Upload Media File'}</span>
                  </Stack>
                  <input type="file" hidden accept={formData.type === 'image' ? 'image/*' : formData.type === 'video' ? 'video/*' : formData.type === 'audio' ? 'audio/*' : '*/*'} onChange={(e) => { const f = e.target.files?.[0]; if (f) setFile(f); }} />
                </Button>
                {file && (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Chip label={file.name} onDelete={() => setFile(null)} size="small" />
                    {formData.type === 'image' && (
                      <Box component="img" src={URL.createObjectURL(file)} alt="" sx={{ width: 60, height: 60, objectFit: 'cover', borderRadius: 1.5 }} />
                    )}
                  </Box>
                )}
                <TextField
                  size="small"
                  label="Caption"
                  value={formData.caption}
                  onChange={(e) => setFormData({ ...formData, caption: e.target.value })}
                  fullWidth
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                />
              </>
            )}

            <TextField
              multiline
              rows={4}
              label={t('whatsapp.templateBody')}
              value={formData.body}
              onChange={(e) => setFormData({ ...formData, body: e.target.value })}
              fullWidth
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              placeholder="Message body — use {{variable}} for dynamic content"
            />

            {formData.type === 'text' && (
              <Box sx={{
                bgcolor: '#f0fdf4',
                borderRadius: 2,
                px: 2, py: 1.5,
                border: '1px solid #bbf7d0',
              }}>
                <Typography variant="caption" fontWeight={600} color="success.dark" sx={{ display: 'block', mb: 0.5 }}>
                  {t('whatsapp.variables')}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                  {extractVariables(formData.body).map((v) => `{{${v}}}`).join(', ') || (
                    <span style={{ opacity: 0.5 }}>No variables — static message</span>
                  )}
                </Typography>
              </Box>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setFormOpen(false)} color="inherit" startIcon={<X size={16} />} sx={{ borderRadius: 2, textTransform: 'none' }}>
            {t('common.cancel')}
          </Button>
          <Button variant="contained" onClick={handleSave} startIcon={<Save size={16} />} sx={{ borderRadius: 2, textTransform: 'none', bgcolor: '#25D366', '&:hover': { bgcolor: '#1ebe5d' } }}>
            {editing ? t('common.update') : t('common.create')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!previewTemplate} onClose={() => setPreviewTemplate(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ pb: 1 }}>
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <Avatar sx={{ width: 36, height: 36, bgcolor: '#25D366', fontSize: 18 }}>
              <Pencil size={18} />
            </Avatar>
            <Box>
              <Typography variant="h6" fontWeight={700}>{previewTemplate?.name}</Typography>
              <Typography variant="caption" color="text.secondary">Template preview</Typography>
            </Box>
          </Stack>
        </DialogTitle>
        <DialogContent sx={{ pt: 3, display: 'flex', justifyContent: 'center' }}>
          {previewTemplate && <TemplateBubblePreview template={previewTemplate} />}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setPreviewTemplate(null)} color="inherit" startIcon={<X size={16} />} sx={{ borderRadius: 2, textTransform: 'none' }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
