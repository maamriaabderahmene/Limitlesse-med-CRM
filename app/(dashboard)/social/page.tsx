'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Box, Typography, Paper, Stack, Button, CircularProgress, Avatar, Chip, ToggleButtonGroup, ToggleButton,
  Alert,
} from '@mui/material';
import { Plus, MessageCircle } from 'lucide-react';
import { useSocialPosts, usePostComments, useSocialSession } from './hooks/useSocialPosts';
import { LivePostPreview, CommentThread } from './components';
import { SocialPostStatus, postStatus } from '@/types';
import type { SocialPost } from '@/types';
import { format } from 'date-fns';
import { apiFetch } from '@/lib/apiFetch';

const FILTERS: { value: SocialPostStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: SocialPostStatus.DRAFT, label: 'Draft' },
  { value: SocialPostStatus.IN_REVIEW, label: 'In Review' },
  { value: SocialPostStatus.PUBLISHED, label: 'Published' },
];

function PostFeedItem({ post, selected, onSelect }: { post: SocialPost; selected: boolean; onSelect: () => void }) {
  const status = postStatus(post);
  const latest = post.versions[post.versions.length - 1];
  return (
    <Box
      onClick={onSelect}
      sx={{
        p: 1.5,
        borderRadius: 2,
        cursor: 'pointer',
        border: 1,
        borderColor: selected ? 'primary.main' : 'divider',
        bgcolor: selected ? 'action.selected' : 'background.paper',
      }}
    >
      <Stack direction="row" spacing={1.5}>
        {latest.images?.[0] ? (
          <Box component="img" src={latest.images[0]} alt="" sx={{ width: 48, height: 48, borderRadius: 1, objectFit: 'cover' }} />
        ) : (
          <Avatar sx={{ width: 48, height: 48, bgcolor: 'action.hover', fontSize: 20 }}>
            {(post.author?.fullName || 'U').charAt(0).toUpperCase()}
          </Avatar>
        )}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" fontWeight={600} noWrap>{post.title || latest.caption || 'Untitled post'}</Typography>
          <Typography variant="caption" color="text.secondary" noWrap>
            {post.author?.fullName} · {format(new Date(post.createdAt), 'MMM d, yyyy')}
          </Typography>
          <Box sx={{ mt: 0.5 }}><Chip label={status} size="small" variant="outlined" color={status === SocialPostStatus.PUBLISHED ? 'success' : status === SocialPostStatus.IN_REVIEW ? 'info' : 'default'} /></Box>
        </Box>
      </Stack>
    </Box>
  );
}

export default function SocialFeedPage() {
  const router = useRouter();
  const { posts, loading, status, setStatus, reload } = useSocialPosts();
  const { userId, isAdmin } = useSocialSession();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const selectedPost = useMemo(
    () => posts.find((p) => p._id === selectedId) || posts[0] || null,
    [posts, selectedId]
  );

  const { comments, loading: commentsLoading, reload: reloadComments, addComment, deleteComment } =
    usePostComments(selectedPost?._id);

  useEffect(() => {
    if (!selectedId && posts.length > 0) setSelectedId(posts[0]._id);
  }, [posts, selectedId]);

  const handleReject = async () => {
    if (!selectedPost) return;
    setError('');
    try {
      await apiFetch(`/api/social/${selectedPost._id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject' }),
      });
      reload();
      reloadComments();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to reject post');
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={2}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <MessageCircle size={26} />
          <Typography variant="h5" fontWeight={700}>Social Media</Typography>
        </Stack>
        <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => router.push('/social/new')}>
          Create Post
        </Button>
      </Stack>

      <ToggleButtonGroup
        size="small"
        exclusive
        value={status ?? 'ALL'}
        onChange={(_, v) => setStatus(v === 'ALL' ? undefined : v)}
        sx={{ mb: 2 }}
      >
        {FILTERS.map((f) => (
          <ToggleButton key={f.value} value={f.value}>{f.label}</ToggleButton>
        ))}
      </ToggleButtonGroup>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}><CircularProgress /></Box>
      ) : posts.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 8, textAlign: 'center' }}>
          <Typography color="text.secondary">No posts yet. Create your first post to get started.</Typography>
          <Button variant="contained" startIcon={<Plus size={16} />} sx={{ mt: 2 }} onClick={() => router.push('/social/new')}>
            Create Post
          </Button>
        </Paper>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: '280px 1fr 1fr', gap: 2, alignItems: 'start' }}>
          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, minHeight: 400 }}>
            <Typography variant="subtitle2" fontWeight={700} px={1} pb={1}>Posts</Typography>
            <Stack spacing={1}>
              {posts.map((p) => (
                <PostFeedItem
                  key={p._id}
                  post={p}
                  selected={selectedPost?._id === p._id}
                  onSelect={() => setSelectedId(p._id)}
                />
              ))}
            </Stack>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2, minHeight: 400 }}>
            {selectedPost && (
              <CommentThread
                comments={comments}
                loading={commentsLoading}
                currentUserId={userId}
                isAdmin={isAdmin}
                onAdd={addComment}
                onDelete={deleteComment}
              />
            )}
          </Paper>

          <Box>
            {selectedPost && (
              <>
                <LivePostPreview
                  data={{
                    caption: selectedPost.versions[selectedPost.versions.length - 1].caption,
                    images: selectedPost.versions[selectedPost.versions.length - 1].images,
                    title: selectedPost.title,
                    authorName: selectedPost.author?.fullName,
                    status: postStatus(selectedPost),
                    createdAt: selectedPost.createdAt,
                  }}
                  onOpen={() => router.push(`/social/${selectedPost._id}`)}
                  actions={
                    isAdmin && postStatus(selectedPost) === SocialPostStatus.IN_REVIEW ? (
                      <Stack direction="row" spacing={1}>
                        <Button size="small" color="success" variant="contained" onClick={() => router.push(`/social/${selectedPost._id}`)}>Approve</Button>
                        <Button size="small" color="error" variant="outlined" onClick={handleReject}>Reject</Button>
                      </Stack>
                    ) : undefined
                  }
                />
                <Typography
                  variant="body2"
                  color="primary"
                  sx={{ mt: 1.5, cursor: 'pointer', textDecoration: 'underline' }}
                  onClick={() => router.push(`/social/${selectedPost._id}`)}
                >
                  Open post details & version history
                </Typography>
              </>
            )}
          </Box>
        </Box>
      )}
    </Box>
  );
}