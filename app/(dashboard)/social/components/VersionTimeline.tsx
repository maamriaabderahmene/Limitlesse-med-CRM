'use client';

import { format } from 'date-fns';
import {
  Box, Paper, Stack, Typography, Divider, Chip, Avatar, Link as MuiLink,
} from '@mui/material';
import { MessageCircle, ExternalLink, CircleDot } from 'lucide-react';
import StatusBadge from './StatusBadge';
import type { SocialPost, SocialPostVersion } from '@/types';
import { SocialPostStatus } from '@/types';

interface VersionTimelineProps {
  post: SocialPost;
}

function reviewerName(version: SocialPostVersion) {
  return version.reviewedBy ? `Reviewed by ${version.reviewedBy}` : 'Not reviewed';
}

export default function VersionTimeline({ post }: VersionTimelineProps) {
  const versions = [...post.versions].sort((a, b) => a.versionNumber - b.versionNumber);

  return (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
      <Stack direction="row" alignItems="center" spacing={1} mb={2}>
        <MessageCircle size={16} />
        <Typography variant="subtitle1" fontWeight={700}>Version History</Typography>
        <Typography variant="caption" color="text.secondary">({versions.length} version{versions.length !== 1 ? 's' : ''})</Typography>
      </Stack>

      {versions.map((v, i) => {
        const isLast = i === versions.length - 1;
        const isPublished = v.status === SocialPostStatus.PUBLISHED;

        return (
          <Box key={v.versionNumber}>
            <Stack direction="row" spacing={1.5}>
              <Stack alignItems="center" spacing={0.5}>
                <Chip
                  label={`v${v.versionNumber}`}
                  size="small"
                  color={isLast ? 'primary' : 'default'}
                  variant={isLast ? 'filled' : 'outlined'}
                />
                {!isLast && <Box sx={{ width: 2, flex: 1, bgcolor: 'divider' }} />}
              </Stack>

              <Box sx={{ flex: 1, pb: isLast ? 0.5 : 2 }}>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                  <StatusBadge status={v.status} />
                  <Typography variant="caption" color="text.secondary">
                    {format(new Date(v.createdAt), 'MMM d, yyyy h:mm a')}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">{reviewerName(v)}</Typography>
                </Stack>

                {v.caption && (
                  <Typography variant="body2" mt={1} sx={{ maxWidth: 520, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                    {v.caption}
                  </Typography>
                )}

                <Stack direction="row" spacing={0.5} mt={1} flexWrap="wrap" useFlexGap>
                  {v.images.map((url, j) => (
                    <Box key={j} component="img" src={url} alt="" sx={{ width: 64, height: 64, borderRadius: 1, objectFit: 'cover' }} />
                  ))}
                </Stack>

                <Stack direction="row" spacing={1} mt={1} alignItems="center" sx={{ fontSize: 13 }}>
                  <CircleDot size={12} color="#9ca3af" />
                  <Typography variant="caption" color="text.secondary">
                    {v.submittedAt && `Submitted ${format(new Date(v.submittedAt), 'MMM d, yyyy')} · `}
                    {v.publishedAt && isPublished && `Published ${format(new Date(v.publishedAt), 'MMM d, yyyy')}`}
                  </Typography>
                </Stack>

                {isPublished && v.facebookUrl && (
                  <MuiLink href={v.facebookUrl} target="_blank" rel="noreferrer" underline="hover" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mt: 0.5, fontSize: 13 }}>
                    <ExternalLink size={14} /> View on Facebook
                  </MuiLink>
                )}

                {v.reviewNote && (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                    Note: {v.reviewNote}
                  </Typography>
                )}
              </Box>
            </Stack>
            {!isLast && <Divider sx={{ ml: 5 }} />}
          </Box>
        );
      })}

      <Stack direction="row" alignItems="center" spacing={1} mt={2} pt={2} borderTop={1} borderColor="divider">
        <Avatar sx={{ width: 28, height: 28, fontSize: 13, bgcolor: 'primary.main' }}>
          {(post.author?.fullName || 'U').charAt(0).toUpperCase()}
        </Avatar>
        <Typography variant="caption" color="text.secondary">
          Created by {post.author?.fullName || 'Unknown'} on {format(new Date(post.createdAt), 'MMM d, yyyy')}
        </Typography>
      </Stack>
    </Paper>
  );
}