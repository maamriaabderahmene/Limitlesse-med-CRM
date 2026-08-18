'use client';

import { useSession } from 'next-auth/react';
import { Monitor, Globe, Clock, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { settingsClasses as cls } from '../classes';

export function SessionSection() {
  const { data: session } = useSession();
  const user = session?.user as Record<string, unknown> | undefined;

  // Format date
  const formatDate = (date: string | Date | undefined) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleString('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  const sessionInfo = [
    {
      icon: Clock,
      label: 'Session expires',
      value: '15 minutes (auto-refreshes)',
    },
    {
      icon: Globe,
      label: 'Inactivity timeout',
      value: '10 minutes',
    },
    {
      icon: Monitor,
      label: 'Current device',
      value: typeof navigator !== 'undefined' 
        ? navigator.userAgent.includes('Windows') ? 'Windows PC'
          : navigator.userAgent.includes('Mac') ? 'Mac'
          : navigator.userAgent.includes('Linux') ? 'Linux'
          : 'Unknown device'
        : 'Loading...',
    },
  ];

  return (
    <div className={cls.section}>
      <div className={cls.sectionHeader}>
        <div>
          <h2 className={cls.sectionTitle}>Session Information</h2>
          <p className={cls.sectionDescription}>Details about your current session</p>
        </div>
      </div>

      <div className={cls.sectionBody}>
        {/* Current session info */}
        <div className="space-y-4 mb-6">
          {sessionInfo.map(({ icon: Icon, label, value }) => (
            <div key={label} className={cn(cls.sessionCard, cls.sessionCardCurrent)}>
              <div className={cls.sessionIcon}>
                <Icon className="w-5 h-5" />
              </div>
              <div className={cls.sessionInfo}>
                <p className={cls.sessionDevice}>{label}</p>
                <p className={cls.sessionMeta}>{value}</p>
              </div>
              <span className={cls.sessionBadge}>Current</span>
            </div>
          ))}
        </div>

        {/* Info card */}
        <div className={cls.infoCard}>
          <Info className={cls.infoIcon} />
          <div className={cls.infoText}>
            <p>
              <strong>JWT Authentication:</strong> Your session token is valid for 15 minutes and automatically 
              refreshes while you&apos;re active. If you&apos;re inactive for 10 minutes, you&apos;ll be signed out automatically.
            </p>
            <p className="mt-2">
              <strong>Security:</strong> Passwords are hashed using bcrypt with 12 rounds. Never share your 
              credentials with anyone.
            </p>
          </div>
        </div>

        {/* Account creation */}
        <div className="mt-6 pt-6 border-t border-surface-border">
          <div className="flex justify-between text-sm">
            <span className="text-ink-muted">Account created</span>
            <span className="text-ink">{formatDate(user?.createdAt as string)}</span>
          </div>
          <div className="flex justify-between text-sm mt-2">
            <span className="text-ink-muted">User ID</span>
            <span className="text-ink font-mono text-xs">{user?.userId as string || 'N/A'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SessionSection;
