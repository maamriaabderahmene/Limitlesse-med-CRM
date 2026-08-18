'use client';

import { useParams } from 'next/navigation';
import { useUserDetail } from '@/hooks/useUsers';
import { useSessions } from '@/hooks/useSessions';
import { cn } from '@/lib/utils';
import {
  Briefcase,
  Mail,
  Shield,
  MapPin,
  Radio,
  Clock,
  Calendar,
  Activity,
} from 'lucide-react';

export default function CommercialDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading } = useUserDetail(id);
  const { data: sessionsData } = useSessions({ userId: id });

  if (isLoading) {
    return (
      <div className="space-y-4 animate-fade-in">
        <div className="card p-6 space-y-3">
          <div className="h-6 w-1/3 shimmer rounded" />
          <div className="h-4 w-1/4 shimmer rounded" />
          <div className="h-4 w-1/2 shimmer rounded" />
        </div>
      </div>
    );
  }

  const commercial = data?.data;
  if (!commercial) return <p className="text-ink-muted">Commercial not found.</p>;

  const sessions = sessionsData?.data ?? [];

  return (
    <div className="max-w-4xl space-y-6 animate-fade-in">
      {/* Header card */}
      <div className="card p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Briefcase className="w-5 h-5 text-accent" />
              <h1 className="text-xl font-bold text-ink">{commercial.fullName}</h1>
            </div>
            <p className="text-sm text-ink-faint font-mono">{commercial.userId}</p>
          </div>
          <div className={cn(
            'flex items-center gap-1 text-sm px-3 py-1 rounded-full',
            commercial.isPresent
              ? 'bg-success-muted text-success'
              : 'bg-surface-overlay text-ink-faint'
          )}>
            <Radio className="w-3.5 h-3.5" />
            {commercial.isPresent ? 'Online' : 'Offline'}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
          <InfoItem icon={Mail} label="Email" value={commercial.email} />
          <InfoItem icon={Shield} label="Role" value={commercial.role} />
          <InfoItem icon={Activity} label="Status" value={commercial.isActive ? 'Active' : 'Deactivated'} />
          <InfoItem
            icon={MapPin}
            label="Wilayas"
            value={commercial.wilayaScope?.length > 0 ? commercial.wilayaScope.join(', ') : 'None'}
          />
        </div>

        {!commercial.isActive && (
          <div className="mt-4 p-3 bg-danger-muted rounded-lg">
            <p className="text-sm text-danger">This commercial account has been deactivated.</p>
          </div>
        )}
      </div>

      {/* Sessions */}
      <div className="card p-6">
        <h2 className="text-lg font-semibold text-ink mb-4 flex items-center gap-2">
          <Clock className="w-5 h-5 text-accent" />
          Recent Sessions
        </h2>

        {sessions.length === 0 ? (
          <p className="text-sm text-ink-faint text-center py-8">No sessions recorded</p>
        ) : (
          <div className="space-y-3">
            {sessions.slice(0, 10).map((session: Record<string, unknown>) => (
              <div key={session._id as string} className="bg-surface-sunken rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-ink">
                    Session #{(session._id as string).slice(-6)}
                  </span>
                  <span className={cn(
                    'text-xs px-2 py-0.5 rounded-full',
                    session.isPresent ? 'bg-success-muted text-success' : 'bg-surface-overlay text-ink-faint'
                  )}>
                    {session.isPresent ? 'Active' : 'Ended'}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-xs text-ink-faint">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    Started: {new Date(session.startedAt as string).toLocaleString()}
                  </span>
                  {Boolean(session.endedAt) && (
                    <span>Ended: {new Date(session.endedAt as string).toLocaleString()}</span>
                  )}
                  <span>Calls: {session.callsLogged as number}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function InfoItem({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div>
      <p className="text-2xs text-ink-faint uppercase tracking-wider flex items-center gap-1 mb-0.5">
        <Icon className="w-3 h-3" />
        {label}
      </p>
      <p className="text-sm text-ink">{value}</p>
    </div>
  );
}