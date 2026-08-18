'use client';

import { useEffect } from 'react';
import { useWhatsAppStatus } from '@/hooks/useWhatsAppStatus';
import { MessageCircle, MessageCircleOff, Loader2 } from 'lucide-react';

interface WhatsAppStatusCellProps {
  sessionId: string | undefined;
  phoneNumber: string | undefined;
  showLabel?: boolean;
  collection: 'client' | 'business';
  documentId: string | undefined;
  onStatusChange?: (isOnWhatsApp: boolean) => void;
}

export function WhatsAppStatusCell({
  sessionId,
  phoneNumber,
  showLabel = false,
  collection,
  documentId,
  onStatusChange,
}: WhatsAppStatusCellProps) {
  const { registered, checking, status } = useWhatsAppStatus({
    phoneNumber,
    collection,
    documentId,
    sessionId,
  });

  // Notify parent when the resolved status changes (debounced + cached upstream).
  useEffect(() => {
    if (!checking) onStatusChange?.(registered);
  }, [checking, registered, onStatusChange]);

  if (!phoneNumber) {
    return (
      <span className="inline-flex items-center gap-1.5 text-gray-300" title="No phone number">
        —
      </span>
    );
  }

  if (!sessionId) {
    return (
      <span className="inline-flex items-center gap-1.5" title="Sign in to check">
        <MessageCircle size={16} className="text-gray-300" />
      </span>
    );
  }

  if (checking) {
    return (
      <span className="inline-flex items-center gap-1.5" title="Checking...">
        <Loader2 size={16} className="animate-spin text-gray-400" />
      </span>
    );
  }

  // Cache hit — show as verified, no further API calls needed
  if (status === 'verified' && registered) {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-green-50"
        title="WhatsApp available (verified)"
      >
        <MessageCircle size={16} className="text-green-500 fill-green-500" />
        {showLabel && <span className="text-xs font-medium text-green-600">WhatsApp</span>}
      </span>
    );
  }

  return registered ? (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-green-50"
      title="WhatsApp available"
    >
      <MessageCircle size={16} className="text-green-500 fill-green-500" />
      {showLabel && <span className="text-xs font-medium text-green-600">WhatsApp</span>}
    </span>
  ) : (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-gray-50"
      title="Not on WhatsApp"
    >
      <MessageCircleOff size={16} className="text-gray-300" />
      {showLabel && <span className="text-xs font-medium text-gray-400">No WA</span>}
    </span>
  );
}
