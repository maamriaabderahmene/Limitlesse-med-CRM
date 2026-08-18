'use client';

import { Box } from '@mui/material';

export interface MessageStatusIconProps {
  status: string;
  fromMe: boolean;
  size?: number;
}

export default function MessageStatusIcon({ status, fromMe, size = 12 }: MessageStatusIconProps) {
  if (!fromMe) return null;

  const color = status === 'read'
    ? '#60a5fa'
    : status === 'delivered' || status === 'sent'
    ? 'rgba(255,255,255,0.5)'
    : 'rgba(255,255,255,0.35)';

  const delivered = status === 'delivered' || status === 'read';

  return (
    <Box component="span" sx={{ fontSize: size, lineHeight: 1, color, display: 'inline-flex', alignItems: 'center' }}>
      {delivered ? (
        <svg width={size} height={size} viewBox="0 0 16 11" fill="none">
          <path d="M11.071.653a.457.457 0 0 0-.304-.102.493.493 0 0 0-.381.178l-6.19 7.636-2.011-2.095a.463.463 0 0 0-.336-.153.44.44 0 0 0-.347.14.507.507 0 0 0-.134.362c0 .14.049.27.147.368l2.34 2.44a.473.473 0 0 0 .345.16h.006a.452.452 0 0 0 .348-.178l6.524-8.045a.477.477 0 0 0 .11-.297.502.502 0 0 0-.127-.364" fill={color} />
          <path d="M14.752.653a.457.457 0 0 0-.304-.102.493.493 0 0 0-.381.178l-6.19 7.636-1.113-1.16c.222.534.045.805-.13 1.003l1.268 1.321a.473.473 0 0 0 .345.16h.006a.452.452 0 0 0 .348-.178l6.524-8.045a.477.477 0 0 0 .11-.297.502.502 0 0 0-.127-.364" fill={color} opacity={status === 'read' ? 0.85 : 0.5} />
        </svg>
      ) : (
        <svg width={size} height={size} viewBox="0 0 12 8" fill="none">
          <path d="M11.053.653a.457.457 0 0 0-.304-.102.493.493 0 0 0-.381.178L4.178 8.365 1.53 6.27a.463.463 0 0 0-.336-.153.44.44 0 0 0-.347.14.507.507 0 0 0-.134.362c0 .14.049.27.147.368l2.34 2.44a.473.473 0 0 0 .345.16h.006a.452.452 0 0 0 .348-.178l6.524-8.045a.477.477 0 0 0 .11-.297.502.502 0 0 0-.127-.364" fill={color} />
        </svg>
      )}
    </Box>
  );
}
