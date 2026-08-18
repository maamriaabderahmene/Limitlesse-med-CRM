'use client';

import { useState, useMemo } from 'react';
import { formatDistanceToNow, format, isToday, isYesterday, isThisWeek } from 'date-fns';
import {
  Phone,
  PhoneOff,
  PhoneIncoming,
  PhoneOutgoing,
  Building2,
  UserPlus,
  Edit3,
  Trash2,
  CheckCircle2,
  Clock,
  MessageSquare,
  FileText,
  Calendar,
  ChevronDown,
  ChevronRight,
  MoreHorizontal,
  Sparkles,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// Event types
export type ActivityEventType =
  | 'call_completed'
  | 'call_missed'
  | 'call_incoming'
  | 'call_outgoing'
  | 'business_created'
  | 'business_updated'
  | 'business_deleted'
  | 'status_changed'
  | 'user_assigned'
  | 'note_added'
  | 'document_uploaded'
  | 'reminder_set'
  | 'follow_up_completed';

export interface ActivityEvent {
  id: string;
  type: ActivityEventType;
  title: string;
  description?: string;
  timestamp: Date;
  user?: {
    name: string;
    avatar?: string;
  };
  metadata?: Record<string, unknown>;
}

interface ActivityTimelineProps {
  events: ActivityEvent[];
  maxItems?: number;
  showFilters?: boolean;
  className?: string;
}

// Enhanced icon and gradient color mapping for event types
const eventConfig: Record<ActivityEventType, { 
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  bgColor: string;
  gradient: string;
  glowColor: string;
}> = {
  call_completed: { 
    icon: Phone, 
    color: 'text-emerald-500', 
    bgColor: 'bg-emerald-500/10',
    gradient: 'from-emerald-500 to-teal-400',
    glowColor: 'rgba(16, 185, 129, 0.4)',
  },
  call_missed: { 
    icon: PhoneOff, 
    color: 'text-red-500', 
    bgColor: 'bg-red-500/10',
    gradient: 'from-red-500 to-rose-400',
    glowColor: 'rgba(239, 68, 68, 0.4)',
  },
  call_incoming: { 
    icon: PhoneIncoming, 
    color: 'text-blue-500', 
    bgColor: 'bg-blue-500/10',
    gradient: 'from-blue-500 to-indigo-400',
    glowColor: 'rgba(59, 130, 246, 0.4)',
  },
  call_outgoing: { 
    icon: PhoneOutgoing, 
    color: 'text-cyan-500', 
    bgColor: 'bg-cyan-500/10',
    gradient: 'from-cyan-500 to-blue-400',
    glowColor: 'rgba(6, 182, 212, 0.4)',
  },
  business_created: { 
    icon: Building2, 
    color: 'text-purple-500', 
    bgColor: 'bg-purple-500/10',
    gradient: 'from-purple-500 to-violet-400',
    glowColor: 'rgba(139, 92, 246, 0.4)',
  },
  business_updated: { 
    icon: Edit3, 
    color: 'text-amber-500', 
    bgColor: 'bg-amber-500/10',
    gradient: 'from-amber-500 to-orange-400',
    glowColor: 'rgba(245, 158, 11, 0.4)',
  },
  business_deleted: { 
    icon: Trash2, 
    color: 'text-red-500', 
    bgColor: 'bg-red-500/10',
    gradient: 'from-red-500 to-pink-400',
    glowColor: 'rgba(239, 68, 68, 0.4)',
  },
  status_changed: { 
    icon: CheckCircle2, 
    color: 'text-emerald-500', 
    bgColor: 'bg-emerald-500/10',
    gradient: 'from-emerald-500 to-green-400',
    glowColor: 'rgba(16, 185, 129, 0.4)',
  },
  user_assigned: { 
    icon: UserPlus, 
    color: 'text-blue-500', 
    bgColor: 'bg-blue-500/10',
    gradient: 'from-blue-500 to-cyan-400',
    glowColor: 'rgba(59, 130, 246, 0.4)',
  },
  note_added: { 
    icon: MessageSquare, 
    color: 'text-cyan-500', 
    bgColor: 'bg-cyan-500/10',
    gradient: 'from-cyan-500 to-teal-400',
    glowColor: 'rgba(6, 182, 212, 0.4)',
  },
  document_uploaded: { 
    icon: FileText, 
    color: 'text-purple-500', 
    bgColor: 'bg-purple-500/10',
    gradient: 'from-purple-500 to-indigo-400',
    glowColor: 'rgba(139, 92, 246, 0.4)',
  },
  reminder_set: { 
    icon: Calendar, 
    color: 'text-amber-500', 
    bgColor: 'bg-amber-500/10',
    gradient: 'from-amber-500 to-yellow-400',
    glowColor: 'rgba(245, 158, 11, 0.4)',
  },
  follow_up_completed: { 
    icon: CheckCircle2, 
    color: 'text-emerald-500', 
    bgColor: 'bg-emerald-500/10',
    gradient: 'from-emerald-500 to-cyan-400',
    glowColor: 'rgba(16, 185, 129, 0.4)',
  },
};

// Group events by date
function groupEventsByDate(events: ActivityEvent[]): Map<string, ActivityEvent[]> {
  const groups = new Map<string, ActivityEvent[]>();
  
  events.forEach(event => {
    const date = new Date(event.timestamp);
    let key: string;
    
    if (isToday(date)) {
      key = 'Today';
    } else if (isYesterday(date)) {
      key = 'Yesterday';
    } else if (isThisWeek(date)) {
      key = format(date, 'EEEE'); // Day name
    } else {
      key = format(date, 'MMM d, yyyy');
    }
    
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key)!.push(event);
  });
  
  return groups;
}

// Enhanced single event item with gradient
function TimelineEvent({ 
  event, 
  isLast,
  onExpand,
  isExpanded,
  index,
}: { 
  event: ActivityEvent; 
  isLast: boolean;
  onExpand?: () => void;
  isExpanded?: boolean;
  index: number;
}) {
  const config = eventConfig[event.type];
  const Icon = config.icon;
  
  return (
    <div 
      className="relative group"
      style={{ 
        animation: 'timeline-reveal 0.5s ease-out forwards',
        animationDelay: `${index * 0.08}s`,
        opacity: 0,
      }}
    >
      {/* Gradient connector line */}
      {!isLast && (
        <div 
          className="absolute left-[19px] top-14 bottom-0 w-[2px]"
          style={{
            background: `linear-gradient(180deg, ${config.glowColor}, rgba(139, 92, 246, 0.2), transparent)`,
          }}
        />
      )}
      
      <div className={cn(
        'flex gap-4 p-4 rounded-xl transition-all duration-300',
        'hover:bg-surface-sunken/60 backdrop-blur-sm',
        'border border-transparent hover:border-surface-border',
        isExpanded && 'bg-surface-sunken/60 border-surface-border'
      )}>
        {/* Gradient dot with glow */}
        <div className="relative flex-shrink-0">
          <div 
            className={cn(
              'w-10 h-10 rounded-xl flex items-center justify-center',
              'transition-all duration-300 group-hover:scale-110',
              `bg-gradient-to-br ${config.gradient}`
            )}
            style={{
              boxShadow: `0 0 20px ${config.glowColor}`,
            }}
          >
            <Icon className="w-5 h-5 text-white" />
          </div>
          {/* Pulse effect on hover */}
          <div 
            className="absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity"
            style={{
              background: `linear-gradient(135deg, ${config.glowColor}, transparent)`,
              animation: 'timeline-pulse 2s ease-out infinite',
            }}
          />
        </div>
        
        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-ink truncate group-hover:text-gradient-accent transition-colors">
                {event.title}
              </p>
              {event.description && (
                <p className={cn(
                  'text-sm text-ink-muted mt-1 leading-relaxed',
                  !isExpanded && 'line-clamp-2'
                )}>
                  {event.description}
                </p>
              )}
            </div>
            
            {/* Actions */}
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
              {event.description && (
                <button
                  onClick={onExpand}
                  className="p-1.5 rounded-lg text-ink-faint hover:text-accent hover:bg-accent/10 transition-all"
                >
                  {isExpanded ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </button>
              )}
              <button className="p-1.5 rounded-lg text-ink-faint hover:text-ink hover:bg-surface-overlay transition-all">
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>
          
          {/* Meta info with gradient accent */}
          <div className="flex items-center gap-4 mt-3 text-xs">
            <span className="flex items-center gap-1.5 text-ink-faint">
              <Clock className="w-3.5 h-3.5" />
              {formatDistanceToNow(new Date(event.timestamp), { addSuffix: true })}
            </span>
            {event.user && (
              <span className="flex items-center gap-1.5">
                <div className={cn(
                  'w-5 h-5 rounded-full flex items-center justify-center text-white text-[9px] font-bold',
                  `bg-gradient-to-br ${config.gradient}`
                )}>
                  {event.user.name.charAt(0)}
                </div>
                <span className="text-ink-muted">{event.user.name}</span>
              </span>
            )}
          </div>
          
          {/* Expanded metadata with gradient border */}
          {isExpanded && event.metadata && (
            <div className="mt-4 relative">
              <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-accent/20 via-purple-500/20 to-accent/20 blur-sm" />
              <div className="relative p-4 bg-surface-sunken/80 backdrop-blur rounded-xl border border-surface-border">
                <div className="flex items-center gap-2 mb-2">
                  <Sparkles className="w-3 h-3 text-accent" />
                  <span className="text-xs font-semibold text-accent">Event Details</span>
                </div>
                <pre className="text-xs text-ink-muted font-mono overflow-x-auto">
                  {JSON.stringify(event.metadata, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
      
      <style jsx>{`
        @keyframes timeline-reveal {
          from { opacity: 0; transform: translateX(-20px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes timeline-pulse {
          0%, 100% { transform: scale(1); opacity: 0; }
          50% { transform: scale(1.3); opacity: 0.3; }
        }
      `}</style>
    </div>
  );
}

// Enhanced date group header with gradient
function DateGroupHeader({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex items-center gap-4 py-4 px-2">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-surface-border to-transparent" />
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold text-ink-muted uppercase tracking-wider">
          {label}
        </span>
        <span className="px-2 py-0.5 bg-gradient-to-r from-accent/10 to-purple-500/10 border border-accent/20 rounded-full text-xs font-semibold text-accent">
          {count}
        </span>
      </div>
      <div className="h-px flex-1 bg-gradient-to-r from-surface-border via-transparent to-transparent" />
    </div>
  );
}

// Enhanced filter button with gradient
function FilterButton({ 
  label, 
  active, 
  onClick,
  icon: Icon,
}: { 
  label: string; 
  active: boolean; 
  onClick: () => void;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-300',
        active 
          ? 'bg-gradient-to-r from-accent to-cyan-400 text-white shadow-[0_0_20px_rgba(6,182,212,0.3)]' 
          : 'bg-surface-sunken text-ink-muted hover:text-ink hover:bg-surface-overlay border border-surface-border hover:border-accent/30'
      )}
    >
      <span className="flex items-center gap-1.5">
        {Icon && <Icon className="w-3 h-3" />}
        {label}
      </span>
    </button>
  );
}

// Main component with enhanced visuals
export function ActivityTimeline({ 
  events, 
  maxItems,
  showFilters = true,
  className,
}: ActivityTimelineProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'calls' | 'business' | 'other'>('all');
  
  // Filter events
  const filteredEvents = useMemo(() => {
    let result = events;
    
    if (filter === 'calls') {
      result = events.filter(e => e.type.startsWith('call_'));
    } else if (filter === 'business') {
      result = events.filter(e => e.type.startsWith('business_') || e.type === 'status_changed');
    } else if (filter === 'other') {
      result = events.filter(e => 
        !e.type.startsWith('call_') && 
        !e.type.startsWith('business_') && 
        e.type !== 'status_changed'
      );
    }
    
    return maxItems ? result.slice(0, maxItems) : result;
  }, [events, filter, maxItems]);
  
  // Group by date
  const groupedEvents = useMemo(() => groupEventsByDate(filteredEvents), [filteredEvents]);
  
  // Flatten for index calculation
  const flatEvents = useMemo(() => {
    const flat: { event: ActivityEvent; dateLabel: string }[] = [];
    groupedEvents.forEach((dateEvents, dateLabel) => {
      dateEvents.forEach(event => flat.push({ event, dateLabel }));
    });
    return flat;
  }, [groupedEvents]);
  
  return (
    <div className={cn('', className)}>
      {/* Filters with gradient styling */}
      {showFilters && (
        <div className="flex items-center gap-2 mb-6 p-1.5 bg-surface-sunken/50 backdrop-blur rounded-2xl border border-surface-border">
          <FilterButton label="All" active={filter === 'all'} onClick={() => setFilter('all')} icon={Zap} />
          <FilterButton label="Calls" active={filter === 'calls'} onClick={() => setFilter('calls')} icon={Phone} />
          <FilterButton label="Business" active={filter === 'business'} onClick={() => setFilter('business')} icon={Building2} />
          <FilterButton label="Other" active={filter === 'other'} onClick={() => setFilter('other')} icon={Sparkles} />
        </div>
      )}
      
      {/* Timeline */}
      {filteredEvents.length === 0 ? (
        <div className="text-center py-16 relative">
          {/* Gradient background */}
          <div className="absolute inset-0 bg-gradient-to-b from-accent/5 via-transparent to-purple-500/5 rounded-2xl" />
          <div className="relative">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-accent/20 to-purple-500/20 flex items-center justify-center mx-auto mb-4">
              <Clock className="w-8 h-8 text-ink-faint" />
            </div>
            <p className="text-ink-muted font-medium">No activity yet</p>
            <p className="text-ink-faint text-sm mt-1">Events will appear here as they happen</p>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {Array.from(groupedEvents.entries()).map(([dateLabel, dateEvents]) => (
            <div key={dateLabel}>
              <DateGroupHeader label={dateLabel} count={dateEvents.length} />
              {dateEvents.map((event, idx) => {
                const globalIndex = flatEvents.findIndex(f => f.event.id === event.id);
                return (
                  <TimelineEvent
                    key={event.id}
                    event={event}
                    isLast={idx === dateEvents.length - 1}
                    isExpanded={expandedId === event.id}
                    onExpand={() => setExpandedId(expandedId === event.id ? null : event.id)}
                    index={globalIndex}
                  />
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default ActivityTimeline;
