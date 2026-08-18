'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { SocialPostStatus } from '@/types';
import type { SocialPost, SocialPostComment } from '@/types';

interface FeedParams {
  page?: number;
  limit?: number;
  status?: SocialPostStatus;
}

export function useSocialPosts(params: FeedParams = {}) {
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(params.page ?? 1);
  const [status, setStatus] = useState<SocialPostStatus | undefined>(params.status);
  const [reloadKey, setReloadKey] = useState(0);

  const limit = params.limit ?? 50;

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    (async () => {
      try {
        const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
        if (status) qs.set('status', status);
        const res = await fetch(`/api/social?${qs.toString()}`);
        const json = await res.json();
        if (active && json.success) {
          setPosts(json.data ?? []);
          setTotal(json.meta?.total ?? 0);
        }
      } catch {
        if (active) setPosts([]);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [page, limit, status, reloadKey]);

  return { posts, total, loading, page, setPage, status, setStatus, reload };
}

export function useSocialPost(postId: string | undefined) {
  const [post, setPost] = useState<SocialPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    if (!postId) return;
    let active = true;
    setLoading(true);
    (async () => {
      try {
        const res = await fetch(`/api/social/${postId}`);
        const json = await res.json();
        if (active && json.success) setPost(json.data);
      } catch {
        if (active) setPost(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [postId, reloadKey]);

  return { post, setPost, loading, reload };
}

export function usePostComments(postId: string | undefined) {
  const [comments, setComments] = useState<SocialPostComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    if (!postId) return;
    let active = true;
    setLoading(true);
    (async () => {
      try {
        const res = await fetch(`/api/social/${postId}/comments`);
        const json = await res.json();
        if (active && json.success) setComments(json.data ?? []);
      } catch {
        if (active) setComments([]);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [postId, reloadKey]);

  const addComment = async (text: string) => {
    if (!postId) return;
    const res = await fetch(`/api/social/${postId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    const json = await res.json();
    if (json.success) reload();
    return json;
  };

  const deleteComment = async (commentId: string) => {
    if (!postId) return;
    const res = await fetch(`/api/social/${postId}/comments/${commentId}`, { method: 'DELETE' });
    const json = await res.json();
    if (json.success) reload();
    return json;
  };

  return { comments, loading, reload, addComment, deleteComment };
}

export function useSocialSession() {
  const { data } = useSession();
  const user = data?.user as { id?: string; role?: string } | undefined;
  return {
    userId: user?.id ?? '',
    isAdmin: user?.role === 'ADMIN',
  };
}