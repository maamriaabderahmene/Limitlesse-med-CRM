'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  Box, Typography, Paper, Stack, Button, Alert, CircularProgress, IconButton,
} from '@mui/material';
import { ArrowLeft, Pencil, Save, Send, CheckCircle2, XCircle } from 'lucide-react';
import { useSocialPost, usePostComments, useSocialSession } from '../hooks/useSocialPosts';
import { LivePostPreview, CommentThread, PostForm, VersionTimeline } from '../components';
import { SocialPostStatus, postStatus } from '@/types';
import type { PostFormState } from '../components/PostForm';

export default function SocialPostDetailPage() {
  const params = useParams<{ postId: string }>();
  const router = useRouter();
  const postId = params?.postId;

  const { post, loading, reload } = useSocialPost(postId);
  const { userId, isAdmin } = useSocialSession();
  const { comments, loading: commentsLoading, reload: reloadComments, addComment, deleteComment } = usePostComments(postId);

  const [editing, setEditing] = useState(false);
  const [formState, setFormState] = useState<PostFormState>({ title: '', caption: '', images: [] });
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [approval, setApproval] = useState<'approve' | 'reject' | null>(null);
  const [facebookUrl, setFacebookUrl] = useState('');

  if (loading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 12 }}><CircularProgress /></Box>;
  }
  if (!post) {
    return <Box sx={{ p: 3 }}><Alert severity="error">Post not found.</Alert></Box>;
  }

  const status = postStatus(post);
  const latest = post.versions[post.versions.length - 1];
  const isAuthor = post.createdBy === userId;
  const canEdit = isAuthor && status === SocialPostStatus.DRAFT;
  const canSubmitReview = isAuthor && status === SocialPostStatus.DRAFT;

  const startEdit = () => {
    setFormState({ title: post.title ?? '', caption: latest.caption, images: latest.images });
    setEditing(true);
  };

  const handleSave = async (submitForReview: boolean) => {
    if (!postId || (!formState.caption.trim() && formState.images.length === 0)) {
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
      const res = await fetch(`/api/social/${postId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formState.title.trim() || null,
          caption: formState.caption,
          images: formState.images,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setError(json.error?.message || 'Failed to save change');
        return;
      }
      if (submitForReview) {
        await fetch(`/api/social/${postId}/submit`, { method: 'POST' });
      }
      setEditing(false);
      reload();
    } catch {
      setError('Failed to save change');
    }
    setSaving(false);
    setSubmitting(false);
  };

  const handleSubmitReview = async () => {
    if (!postId) return;
    setError('');
    try {
      const res = await fetch(`/api/social/${postId}/submit`, { method: 'POST' });
      const json = await res.json();
      if (!json.success) setError(json.error?.message || 'Failed to submit');
      reload();
    } catch {
      setError('Failed to submit for review');
    }
  };

  const handleApprove = async () => {
    if (!postId || approval !== 'approve') return;
    setError('');
    try {
      const res = await fetch(`/api/social/${postId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve', facebookUrl: facebookUrl.trim() || undefined }),
      });
      const json = await res.json();
      if (!json.success) setError(json.error?.message || 'Failed to approve');
      setApproval(null);
      setFacebookUrl('');
      reload();
      reloadComments();
    } catch {
      setError('Failed to approve post');
    }
  };

  const handleReject = async () => {
    if (!postId) return;
    setError('');
    try {
      const res = await fetch(`/api/social/${postId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject' }),
      });
      const json = await res.json();
      if (!json.success) setError(json.error?.message || 'Failed to reject');
      reload();
    } catch {
      setError('Failed to reject post');
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" alignItems="center" spacing={1} mb={2}>
        <IconButton onClick={() => router.back()}><ArrowLeft size={20} /></IconButton>
        <Typography variant="h5" fontWeight={700}>Post Details</Typography>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {editing ? (
        <Box>
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2, mb: 2 }}>
            <Typography variant="subtitle1" fontWeight={700} mb={2}>Edit Post — this creates a new version (v{latest.versionNumber + 1})</Typography>
            <PostForm disabled={false} initial={formState} onChange={setFormState} />
            <Stack direction="row" spacing={1} justifyContent="flex-end" mt={2}>
              <Button onClick={() => setEditing(false)}>Cancel</Button>
              <Button disabled={saving || submitting} onClick={() => handleSave(false)} startIcon={<Save size={14} />}>
                {saving ? <CircularProgress size={16} /> : 'Save Draft'}
              </Button>
              <Button variant="contained" disabled={saving || submitting} onClick={() => handleSave(true)} startIcon={<Send size={14} />}>
                {submitting ? <CircularProgress size={16} /> : 'Save & Submit for Review'}
              </Button>
            </Stack>
          </Paper>
        </Box>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, mb: 2 }}>
          <Box>
            <LivePostPreview
              data={{
                caption: latest.caption,
                images: latest.images,
                title: post.title,
                authorName: post.author?.fullName,
                status,
                createdAt: post.createdAt,
              }}
              actions={
                canEdit ? (
                  <Button size="small" variant="outlined" startIcon={<Pencil size={14} />} onClick={startEdit}>Edit</Button>
                ) : undefined
              }
            />

            <Stack direction="row" spacing={1} mt={2}>
              {canSubmitReview && status === SocialPostStatus.DRAFT && (
                <Button variant="contained" onClick={handleSubmitReview} startIcon={<Send size={14} />}>
                  Submit for Review
                </Button>
              )}
              {isAdmin && status === SocialPostStatus.IN_REVIEW && (
                <>
                  <Button variant="contained" color="success" onClick={() => { setApproval('approve'); }} startIcon={<CheckCircle2 size={14} />}>
                    Approve & Publish
                  </Button>
                  <Button variant="outlined" color="error" onClick={handleReject} startIcon={<XCircle size={14} />}>
                    Reject
                  </Button>
                </>
              )}
            </Stack>

            {approval === 'approve' && (
              <Paper variant="outlined" sx={{ p: 2, mt: 2, borderRadius: 2 }}>
                <Stack spacing={1}>
                  <Typography variant="body2" fontWeight={600}>Publish to Facebook</Typography>
                  <Stack direction="row" spacing={1}>
                    <input
                      placeholder="Facebook post URL (optional)"
                      value={facebookUrl}
                      onChange={(e) => setFacebookUrl(e.target.value)}
                      style={{ padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: 8, flex: 1, fontSize: 14 }}
                    />
                    <Button variant="contained" color="success" onClick={handleApprove}>Confirm</Button>
                    <Button onClick={() => setApproval(null)}>Cancel</Button>
                  </Stack>
                </Stack>
              </Paper>
            )}
          </Box>

          <Box>
            <CommentThread
              comments={comments}
              loading={commentsLoading}
              currentUserId={userId}
              isAdmin={isAdmin}
              onAdd={addComment}
              onDelete={deleteComment}
            />
          </Box>
        </Box>
      )}

      <VersionTimeline post={post} />
    </Box>
  );
}