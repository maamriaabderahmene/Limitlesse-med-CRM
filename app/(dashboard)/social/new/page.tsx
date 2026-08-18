'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Box, Typography, Stack, Button, Alert, CircularProgress, IconButton,
} from '@mui/material';
import { ArrowLeft, Send } from 'lucide-react';
import { PostForm, LivePostPreview } from '../components';
import type { PostFormState } from '../components/PostForm';
import { SocialPostStatus } from '@/types';

export default function NewSocialPostPage() {
  const router = useRouter();
  const [state, setState] = useState<PostFormState>({ title: '', caption: '', images: [] });
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const canSubmit = state.caption.trim().length > 0 || state.images.length > 0;

  const createDraft = async (submitForReview: boolean) => {
    if (!canSubmit) {
      setError('Provide a caption or at least one image');
      return;
    }
    setError('');
    if (submitForReview) {
      setSubmitting(true);
    } else {
      setSaving(true);
    }
    try {
      const res = await fetch('/api/social', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: state.title.trim() || undefined,
          caption: state.caption,
          images: state.images,
        }),
      });
      const json = await res.json();
      if (json.success) {
        const newPostId = json.data._id as string;
        if (submitForReview) {
          await fetch(`/api/social/${newPostId}/submit`, { method: 'POST' });
        }
        router.push(`/social/${newPostId}`);
      } else {
        setError(json.error?.message || 'Failed to create post');
      }
    } catch {
      setError('Failed to create post');
    }
    setSaving(false);
    setSubmitting(false);
  };

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" alignItems="center" spacing={1} mb={3}>
        <IconButton onClick={() => router.back()}><ArrowLeft size={20} /></IconButton>
        <Typography variant="h5" fontWeight={700}>New Social Post</Typography>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, alignItems: 'start' }}>
        <Box>
          <PostForm onChange={setState} />
          <Stack direction="row" spacing={1} justifyContent="flex-end" mt={2}>
            <Button disabled={saving || submitting} onClick={() => createDraft(false)} startIcon={<Send size={14} />}>
              {saving ? <CircularProgress size={16} /> : 'Save Draft'}
            </Button>
            <Button
              variant="contained"
              disabled={!canSubmit || saving || submitting}
              onClick={() => createDraft(true)}
              startIcon={<Send size={14} />}
            >
              {submitting ? <CircularProgress size={16} /> : 'Save & Submit for Review'}
            </Button>
          </Stack>
        </Box>

        <Box>
          <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1}>
            <Typography variant="subtitle1" fontWeight={700}>Live Preview</Typography>
          </Stack>
          <LivePostPreview data={{ ...state, status: SocialPostStatus.DRAFT }} />
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            This is a live Facebook-style preview of your post.
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}