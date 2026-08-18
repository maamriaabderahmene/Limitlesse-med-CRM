'use client';

import { useState } from 'react';
import {
  Box, Paper, Stack, TextField, Button, IconButton, Typography, Alert, CircularProgress,
} from '@mui/material';
import { Upload, Trash2, ImageOff } from 'lucide-react';

export interface PostFormState {
  title: string;
  caption: string;
  images: string[];
}

interface PostFormProps {
  disabled?: boolean;
  initial?: Partial<PostFormState>;
  onChange: (state: PostFormState) => void;
}

export default function PostForm({ disabled = false, initial = {}, onChange }: PostFormProps) {
  const [title, setTitle] = useState(initial.title ?? '');
  const [caption, setCaption] = useState(initial.caption ?? '');
  const [images, setImages] = useState<string[]>(initial.images ?? []);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const emit = (next: { title?: string; caption?: string; images?: string[] }) => {
    onChange({
      title: next.title ?? title,
      caption: next.caption ?? caption,
      images: next.images ?? images,
    });
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;
    setUploading(true);
    setError('');

    let signatureData: { signature: string; timestamp: number; folder: string; cloudName: string; apiKey: string };
    try {
      const signRes = await fetch('/api/upload');
      const signJson = await signRes.json();
      if (!signJson.success) throw new Error('Failed to get upload signature');
      signatureData = signJson.data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to get upload signature');
      setUploading(false);
      e.target.value = '';
      return;
    }

    const uploaded: string[] = [];
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('api_key', signatureData.apiKey);
        fd.append('timestamp', signatureData.timestamp.toString());
        fd.append('signature', signatureData.signature);
        fd.append('folder', signatureData.folder);

        const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${signatureData.cloudName}/auto/upload`, {
          method: 'POST',
          body: fd,
        });
        const uploadData = await uploadRes.json();
        if (!uploadData.secure_url) {
          setError(uploadData?.error?.message || `Cloudinary upload failed (${uploadRes.status})`);
          continue;
        }
        uploaded.push(uploadData.secure_url);
      }
      if (uploaded.length > 0) {
        const next = [...images, ...uploaded];
        setImages(next);
        emit({ images: next });
      }
    } catch {
      setError('Image upload failed');
    }
    setUploading(false);
    e.target.value = '';
  };

  const removeImage = (index: number) => {
    const next = images.filter((_, i) => i !== index);
    setImages(next);
    emit({ images: next });
  };

  return (
    <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
      <Stack spacing={2.5}>
        <Box>
          <Typography variant="subtitle1" fontWeight={700} mb={1}>Post Details</Typography>
        </Box>

        {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}

        <TextField
          label="Title (optional)"
          fullWidth
          size="small"
          value={title}
          disabled={disabled}
          onChange={(e) => { setTitle(e.target.value); emit({ title: e.target.value }); }}
        />

        <TextField
          label="Caption"
          fullWidth
          size="small"
          multiline
          rows={5}
          value={caption}
          disabled={disabled}
          onChange={(e) => { setCaption(e.target.value); emit({ caption: e.target.value }); }}
          placeholder="Write the post caption that will be published on Facebook..."
        />

        <Box>
          <Typography variant="subtitle2" fontWeight={600} mb={1}>Images</Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {images.map((url, i) => (
              <Box key={i} sx={{ position: 'relative', width: 96, height: 96 }}>
                <Box component="img" src={url} alt="" sx={{ width: 96, height: 96, borderRadius: 1, objectFit: 'cover' }} />
                {!disabled && (
                  <IconButton
                    size="small"
                    sx={{ position: 'absolute', top: -6, right: -6, bgcolor: 'error.main', color: '#fff', '&:hover': { bgcolor: 'error.dark' } }}
                    onClick={() => removeImage(i)}
                  >
                    <Trash2 size={12} />
                  </IconButton>
                )}
              </Box>
            ))}
            {!disabled && (
              <Button variant="outlined" component="label" sx={{ width: 96, height: 96, borderStyle: 'dashed' }}>
                {uploading ? <CircularProgress size={20} /> : <Upload size={20} />}
                <input type="file" accept="image/*" multiple hidden onChange={handleUpload} />
              </Button>
            )}
          </Stack>
          {images.length === 0 && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1 }}>
              <ImageOff size={14} /> No images yet — add one to preview
            </Typography>
          )}
        </Box>
      </Stack>
    </Paper>
  );
}