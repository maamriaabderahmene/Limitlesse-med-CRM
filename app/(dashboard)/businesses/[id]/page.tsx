'use client';

import { useParams, useRouter } from 'next/navigation';
import { useBusinessDetail } from '@/hooks/useBusinesses';
import { useComments, useAddComment, useNotes, useAddNote } from '@/hooks/useCommentsNotes';
import { cn } from '@/lib/utils';
import { useState, useMemo } from 'react';
import { InlineWhatsAppChat } from '@/components/whatsapp';
import { formatDistanceToNow } from 'date-fns';
import { ErrorState } from '@/components/organisms';
import { PromoteToClientDialog } from '@/components/organisms/PromoteToClientDialog';
import { UnassignedCommercialDot } from '@/components/atoms/UnassignedCommercialDot';
import {
  Building2,
  Phone,
  MapPin,
  Star,
  MessageSquare,
  StickyNote,
  Send,
  Tag,
  Clock,
  User,
  Calendar,
  FileSpreadsheet,
  PhoneCall,
  CheckCircle,
  AlertCircle,
  TrendingUp,
  ArrowLeft,
  ExternalLink,
  Copy,
  MoreHorizontal,
  History,
  Target,
  Zap,
  Plus,
  Sparkles,
  Activity,
  Eye,
  Edit3,
  RefreshCw,
  UserPlus,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

// Status configuration with colors and icons
const STATUS_CONFIG: Record<string, { color: string; bgColor: string; icon: React.ElementType }> = {
  UNTREATED: { color: 'text-amber-500', bgColor: 'bg-amber-500/10', icon: Clock },
  IN_PROGRESS: { color: 'text-blue-500', bgColor: 'bg-blue-500/10', icon: Activity },
  TREATED: { color: 'text-emerald-500', bgColor: 'bg-emerald-500/10', icon: CheckCircle },
  CLIENT: { color: 'text-indigo-500', bgColor: 'bg-indigo-500/10', icon: UserPlus },
  ARCHIVED: { color: 'text-gray-500', bgColor: 'bg-gray-500/10', icon: Eye },
};

// Lead score colors
function getScoreColor(score: number | null | undefined) {
  if (score == null) return { color: 'text-ink-faint', bg: 'bg-surface-sunken' };
  if (score >= 8) return { color: 'text-emerald-500', bg: 'bg-emerald-500/10' };
  if (score >= 6) return { color: 'text-cyan-500', bg: 'bg-cyan-500/10' };
  if (score >= 4) return { color: 'text-amber-500', bg: 'bg-amber-500/10' };
  return { color: 'text-red-500', bg: 'bg-red-500/10' };
}

// Skeleton loader component
function Skeleton({ className }: { className?: string }) {
  return <div className={cn('shimmer rounded', className)} />;
}

// Timeline event types
type TimelineEventType = 'created' | 'assigned' | 'call' | 'treated' | 'status_change' | 'comment' | 'note';

interface TimelineEvent {
  id: string;
  type: TimelineEventType;
  title: string;
  description?: string;
  timestamp: Date;
  user?: string;
}

export default function BusinessDetailPage() {
  const { t } = useTranslation();
  const formatRelative = (dateStr: string | null | undefined): string => {
if (!dateStr) return t('common.none');
    return formatDistanceToNow(new Date(dateStr), { addSuffix: true });
  };
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: bizData, isLoading, isError, error, refetch, isFetching } = useBusinessDetail(id);
  const { data: commentsData } = useComments(id);
  const { data: notesData } = useNotes(id);
  const addComment = useAddComment();
  const addNote = useAddNote();

  const [commentText, setCommentText] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [promoteDialogOpen, setPromoteDialogOpen] = useState(false);
  const [whatsappChatOpen, setWhatsappChatOpen] = useState(false);

  // Copy to clipboard helper
  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Generate timeline events from business data
  const timelineEvents = useMemo(() => {
    if (!bizData?.data) return [];
    const biz = bizData.data;
    const events: TimelineEvent[] = [];

    // Created event
    if (biz.createdAt) {
      events.push({
        id: 'created',
        type: 'created',
        title: t('business.timeline.created'),
        description: t('business.timeline.createdDesc'),
        timestamp: new Date(biz.createdAt),
      });
    }

    // Assigned event
    if (biz.assignedAt) {
      const assignedUser = biz.assignedTo as Record<string, string> | null;
      events.push({
        id: 'assigned',
        type: 'assigned',
        title: t('business.timeline.assigned'),
        description: assignedUser?.fullName || t('business.timeline.unknownAgent'),
        timestamp: new Date(biz.assignedAt),
        user: assignedUser?.fullName,
      });
    }

    // Last call event
    if (biz.lastCallAt) {
      events.push({
        id: 'call',
        type: 'call',
        title: t('business.timeline.lastCall'),
        description: t('business.timeline.callDesc'),
        timestamp: new Date(biz.lastCallAt),
      });
    }

    // Treated event
    if (biz.treatedAt) {
      events.push({
        id: 'treated',
        type: 'treated',
        title: t('business.timeline.treated'),
        description: t('business.timeline.treatedDesc', { score: biz.leadScore || t('common.none') }),
        timestamp: new Date(biz.treatedAt),
      });
    }

    // Sort by timestamp descending
    return events.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }, [bizData, t]);

  // Loading state
  if (isLoading) {
    return (
      <div className="animate-fade-in">
        <div className="flex items-center gap-4 mb-6">
          <Skeleton className="w-10 h-10 rounded-xl" />
          <div>
            <Skeleton className="w-48 h-6 mb-2" />
            <Skeleton className="w-32 h-4" />
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Skeleton className="h-64 rounded-2xl" />
            <Skeleton className="h-48 rounded-2xl" />
          </div>
          <div className="space-y-6">
            <Skeleton className="h-96 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  // Error state - using enhanced ErrorState component
  if (isError) {
    return (
      <div className="animate-fade-in">
        <ErrorState
          title={t('business.errorLoading')}
          message={(error as Error)?.message || t('errors.serverError')}
          errorType="server"
          onRetry={() => refetch()}
          showBack
          showHome={false}
          error={error as Error}
        />
      </div>
    );
  }

  const biz = bizData?.data;
  if (!biz) {
    return (
      <div className="card p-8 text-center animate-fade-in">
        <div className="w-16 h-16 rounded-2xl bg-surface-sunken flex items-center justify-center mx-auto mb-4">
          <Building2 className="w-8 h-8 text-ink-faint" />
        </div>
        <h2 className="text-xl font-bold text-ink mb-2">{t('business.notFound')}</h2>
        <p className="text-ink-muted mb-6">{t('business.notFoundDesc')}</p>
        <button onClick={() => router.push('/businesses')} className="btn-secondary">
          <ArrowLeft className="w-4 h-4 mr-2" />
          {t('common.back')}
        </button>
      </div>
    );
  }

  const comments = commentsData?.data ?? [];
  const notes = notesData?.data ?? [];
  const assignedUser = biz.assignedTo as Record<string, string> | null;
  const importBatch = biz.importBatchId as Record<string, string> | null;
  const statusConfig = STATUS_CONFIG[biz.status] || STATUS_CONFIG.ARCHIVED;
  const StatusIcon = statusConfig.icon;
  const scoreColors = getScoreColor(biz.leadScore);

  return (
    <div className="animate-fade-in">
      {/* Top Navigation Bar */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => router.push('/businesses')}
            className="p-2.5 rounded-xl bg-surface-overlay hover:bg-surface-sunken transition-colors group"
          >
            <ArrowLeft className="w-5 h-5 text-ink-muted group-hover:text-ink transition-colors" />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <UnassignedCommercialDot
                  assignedRole={biz.assignedRole as string | null | undefined}
                  assignedTo={biz.assignedTo as string | null | undefined}
                  size={10}
                />
                <h1 className="text-2xl font-bold text-ink">{biz.businessName}</h1>
              </div>
              <div className={cn(
                'flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium',
                statusConfig.bgColor, statusConfig.color
              )}>
                <StatusIcon className="w-3.5 h-3.5" />
                {biz.status === 'CLIENT' ? t('client.single') : t(`status.${biz.status}`)}
              </div>
            </div>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-sm text-ink-faint font-mono">{biz.bizId}</span>
              <button
                onClick={() => copyToClipboard(biz.bizId, 'bizId')}
                className="p-1 rounded hover:bg-surface-overlay transition-colors"
              >
                <Copy className={cn('w-3.5 h-3.5', copiedField === 'bizId' ? 'text-success' : 'text-ink-faint')} />
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isFetching && (
            <div className="flex items-center gap-2 text-xs text-ink-faint">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              {t('common.syncing')}
            </div>
          )}
          {biz.status !== 'CLIENT' && (
            <button
              onClick={() => setPromoteDialogOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 transition-colors text-sm font-medium"
            >
              <UserPlus className="w-4 h-4" />
              {t('client.promoteToClient')}
            </button>
          )}
          <button className="p-2.5 rounded-xl bg-surface-overlay hover:bg-surface-sunken transition-colors">
            <Edit3 className="w-5 h-5 text-ink-muted" />
          </button>
          <button className="p-2.5 rounded-xl bg-surface-overlay hover:bg-surface-sunken transition-colors">
            <MoreHorizontal className="w-5 h-5 text-ink-muted" />
          </button>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Timeline & Tracking */}
        <div className="lg:col-span-2 space-y-6">
          {/* Hero Card with Key Metrics */}
          <div className="card overflow-hidden">
            {/* Gradient header */}
            <div className="h-2 bg-gradient-to-r from-accent via-cyan-400 to-purple-500" />
            
            <div className="p-6">
              {/* Quick Stats Row */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                {/* Lead Score */}
                <div className={cn('rounded-xl p-4 relative overflow-hidden', scoreColors.bg)}>
                  <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-white/5 to-transparent rounded-bl-full" />
                  <div className="flex items-center gap-2 mb-2">
                    <Target className={cn('w-4 h-4', scoreColors.color)} />
                    <span className="text-xs text-ink-muted uppercase tracking-wider">{t('business.leadScore')}</span>
                  </div>
                  <p className={cn('text-3xl font-bold', scoreColors.color)}>
                    {biz.leadScore != null ? biz.leadScore : '—'}
                    <span className="text-lg text-ink-faint">/10</span>
                  </p>
                </div>

                {/* Google Rating */}
                <div className="bg-surface-sunken rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Star className="w-4 h-4 text-amber-500" />
                    <span className="text-xs text-ink-muted uppercase tracking-wider">{t('business.rating')}</span>
                  </div>
                  <p className="text-3xl font-bold text-ink">
                    {biz.googleRating || '—'}
                    <span className="text-lg text-ink-faint">/5</span>
                  </p>
                </div>

                {/* Last Call */}
                <div className="bg-surface-sunken rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <PhoneCall className="w-4 h-4 text-blue-500" />
                    <span className="text-xs text-ink-muted uppercase tracking-wider">{t('business.lastCall')}</span>
                  </div>
                  <p className="text-sm font-medium text-ink">{formatRelative(biz.lastCallAt)}</p>
                </div>

                {/* Assignment */}
                <div className="bg-surface-sunken rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <User className="w-4 h-4 text-purple-500" />
                    <span className="text-xs text-ink-muted uppercase tracking-wider">{t('business.assignedTo')}</span>
                  </div>
                  <p className="text-sm font-medium text-ink truncate">
                    {assignedUser?.fullName || t('common.none')}
                  </p>
                </div>
              </div>

              {/* Contact & Location Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Contact Card */}
                <div className="bg-surface-overlay rounded-xl p-4 border border-surface-border">
                  <h3 className="text-sm font-semibold text-ink mb-3 flex items-center gap-2">
                    <Phone className="w-4 h-4 text-accent" />
                    {t('client.contactInfo')}
                  </h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-ink-muted">{t('business.phone')}</span>
                      <div className="flex items-center gap-2">
                        <a 
                          href={`tel:${(biz.phoneNumbers as string[])?.[0] ?? ''}`}
                          className="text-sm font-medium text-accent hover:underline"
                        >
                          {(biz.phoneNumbers as string[])?.join(', ') ?? '-'}
                        </a>
                          <button
                            onClick={() => copyToClipboard((biz.phoneNumbers as string[])?.[0] ?? '', 'phone')}
                            className="p-1 rounded hover:bg-surface-sunken transition-colors"
                          >
                            <Copy className={cn('w-3.5 h-3.5', copiedField === 'phone' ? 'text-success' : 'text-ink-faint')} />
                          </button>
                        </div>
                      </div>
                      {(biz.phoneNumbers as string[])?.[0] && (
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-ink-muted">WhatsApp</span>
                          <button
                            onClick={() => setWhatsappChatOpen(true)}
                            className="text-sm font-medium text-emerald-500 hover:text-emerald-400 transition-colors"
                          >
                            Send Message
                          </button>
                        </div>
                      )}
                    {biz.website && (
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-ink-muted">{t('common.website')}</span>
                        <a 
                          href={biz.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-sm text-accent hover:underline"
                        >
                          {t('common.visit')} <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                  </div>
                </div>

                {/* Location Card */}
                <div className="bg-surface-overlay rounded-xl p-4 border border-surface-border">
                  <h3 className="text-sm font-semibold text-ink mb-3 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-accent" />
                    {t('common.location')}
                  </h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-ink-muted">{t('business.wilaya')}</span>
                      <span className="text-sm font-medium text-ink">{biz.wilayaCode}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-ink-muted">{t('business.district')}</span>
                      <span className="text-sm font-medium text-ink">{biz.district || t('common.none')}</span>
                    </div>
                    {biz.fullAddress && (
                      <p className="text-xs text-ink-muted pt-2 border-t border-surface-border">
                        {biz.fullAddress}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Categories with enhanced styling */}
              {biz.categories && biz.categories.length > 0 && (
                <div className="mt-6 p-4 bg-surface-overlay rounded-xl border border-surface-border">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center">
                      <Tag className="w-4 h-4 text-purple-500" />
                    </div>
                    <h3 className="text-sm font-semibold text-ink">{t('business.categories')}</h3>
                    <span className="text-xs text-ink-faint bg-surface-sunken px-2 py-0.5 rounded-full">
                      {biz.categories.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {biz.categories.map((cat: string, idx: number) => {
                      const colors = [
                        'from-cyan-500/20 to-blue-500/20 text-cyan-600 border-cyan-500/30',
                        'from-purple-500/20 to-pink-500/20 text-purple-600 border-purple-500/30',
                        'from-emerald-500/20 to-teal-500/20 text-emerald-600 border-emerald-500/30',
                        'from-amber-500/20 to-orange-500/20 text-amber-600 border-amber-500/30',
                        'from-rose-500/20 to-red-500/20 text-rose-600 border-rose-500/30',
                      ];
                      const colorClass = colors[idx % colors.length];
                      return (
                        <span 
                          key={cat} 
                          className={`px-3 py-1.5 bg-gradient-to-r ${colorClass} rounded-lg text-xs font-medium border transition-transform hover:scale-105 cursor-default`}
                        >
                          {cat}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Activity Timeline */}
          <div className="card p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold text-ink flex items-center gap-2">
                <History className="w-5 h-5 text-accent" />
                {t('business.activityTimeline')}
              </h2>
              <span className="text-xs text-ink-faint">{t('business.events', { count: timelineEvents.length })}</span>
            </div>

            {timelineEvents.length === 0 ? (
              <div className="text-center py-8">
                <div className="relative w-16 h-16 mx-auto mb-4">
                  <div className="absolute inset-0 bg-gradient-to-br from-accent/20 to-purple-500/20 rounded-2xl animate-pulse" />
                  <div className="absolute inset-2 bg-surface-sunken rounded-xl flex items-center justify-center">
                    <Clock className="w-6 h-6 text-ink-faint" />
                  </div>
                </div>
                <p className="text-sm text-ink-muted">{t('business.noActivity')}</p>
              </div>
            ) : (
              <div className="relative">
                {/* Gradient timeline line */}
                <div 
                  className="absolute left-5 top-0 bottom-0 w-0.5 rounded-full" 
                  style={{
                    background: 'linear-gradient(180deg, var(--accent) 0%, #8b5cf6 50%, #ec4899 100%)',
                    opacity: 0.4,
                  }}
                />
                {/* Glowing overlay on line */}
                <div 
                  className="absolute left-[18px] top-0 bottom-0 w-1 rounded-full blur-sm" 
                  style={{
                    background: 'linear-gradient(180deg, var(--accent) 0%, #8b5cf6 50%, #ec4899 100%)',
                    opacity: 0.2,
                  }}
                />
                
                <div className="space-y-4">
                  {timelineEvents.map((event, idx) => {
                    const iconConfig = {
                      created: { icon: Sparkles, color: 'text-purple-500', bg: 'bg-purple-500/10', gradient: 'from-purple-500 to-pink-500' },
                      assigned: { icon: User, color: 'text-blue-500', bg: 'bg-blue-500/10', gradient: 'from-blue-500 to-cyan-500' },
                      call: { icon: PhoneCall, color: 'text-cyan-500', bg: 'bg-cyan-500/10', gradient: 'from-cyan-500 to-teal-500' },
                      treated: { icon: CheckCircle, color: 'text-emerald-500', bg: 'bg-emerald-500/10', gradient: 'from-emerald-500 to-green-500' },
                      status_change: { icon: Activity, color: 'text-amber-500', bg: 'bg-amber-500/10', gradient: 'from-amber-500 to-orange-500' },
                      comment: { icon: MessageSquare, color: 'text-pink-500', bg: 'bg-pink-500/10', gradient: 'from-pink-500 to-rose-500' },
                      note: { icon: StickyNote, color: 'text-orange-500', bg: 'bg-orange-500/10', gradient: 'from-orange-500 to-red-500' },
                    }[event.type];
                    const EventIcon = iconConfig.icon;

                    return (
                      <div 
                        key={event.id} 
                        className="relative flex gap-4 pl-2 group animate-fade-in"
                        style={{ animationDelay: `${idx * 100}ms` }}
                      >
                        {/* Node connector dot on the line */}
                        <div className="absolute left-[17px] top-4 w-2 h-2 rounded-full bg-gradient-to-br from-accent to-purple-500 shadow-[0_0_8px_rgba(6,182,212,0.5)]" />
                        
                        {/* Icon with gradient border */}
                        <div className="relative flex-shrink-0 z-10">
                          <div className={cn(
                            'w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300',
                            'group-hover:scale-110 group-hover:shadow-lg',
                            iconConfig.bg
                          )}
                          style={{
                            boxShadow: '0 0 0 2px var(--surface), 0 0 0 3px var(--surface-border)',
                          }}
                          >
                            <EventIcon className={cn('w-5 h-5', iconConfig.color)} />
                          </div>
                          {/* Hover glow effect */}
                          <div className={cn(
                            'absolute inset-0 rounded-xl bg-gradient-to-br opacity-0 group-hover:opacity-30 transition-opacity blur-md -z-10',
                            iconConfig.gradient
                          )} />
                        </div>
                        
                        {/* Content card */}
                        <div className="flex-1 pb-4">
                          <div className={cn(
                            'p-3 rounded-xl bg-surface-overlay border border-surface-border',
                            'transition-all duration-300 group-hover:border-accent/30 group-hover:shadow-lg',
                            'group-hover:bg-gradient-to-r group-hover:from-surface-overlay group-hover:to-accent/5'
                          )}>
                            <div className="flex items-start justify-between">
                              <div>
                                <p className="text-sm font-semibold text-ink group-hover:text-accent transition-colors">
                                  {event.title}
                                </p>
                                {event.description && (
                                  <p className="text-xs text-ink-muted mt-1">{event.description}</p>
                                )}
                              </div>
                              <span className="text-xs text-ink-faint bg-surface-sunken px-2 py-1 rounded-md">
                                {formatRelative(event.timestamp.toISOString())}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Treatment Status */}
          {biz.treatmentStatus && Object.keys(biz.treatmentStatus).length > 0 && (
            <div className="card p-6">
              <h2 className="text-lg font-semibold text-ink mb-4 flex items-center gap-2">
                <Zap className="w-5 h-5 text-accent" />
                {t('business.treatmentDetails')}
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {biz.treatmentStatus.didRespond != null && (
                  <div className={cn(
                    'rounded-xl p-4 text-center',
                    biz.treatmentStatus.didRespond ? 'bg-emerald-500/10' : 'bg-red-500/10'
                  )}>
                    <div className={cn(
                      'w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-2',
                      biz.treatmentStatus.didRespond ? 'bg-emerald-500/20' : 'bg-red-500/20'
                    )}>
                      {biz.treatmentStatus.didRespond ? (
                        <CheckCircle className="w-5 h-5 text-emerald-500" />
                      ) : (
                        <AlertCircle className="w-5 h-5 text-red-500" />
                      )}
                    </div>
                    <p className="text-xs text-ink-muted uppercase tracking-wider mb-1">{t('business.response')}</p>
                    <p className={cn(
                      'text-sm font-semibold',
                      biz.treatmentStatus.didRespond ? 'text-emerald-500' : 'text-red-500'
                    )}>
                      {biz.treatmentStatus.didRespond ? t('business.responded') : t('business.noResponse')}
                    </p>
                  </div>
                )}
                {biz.treatmentStatus.interest && (
                  <div className="bg-accent/10 rounded-xl p-4 text-center">
                    <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center mx-auto mb-2">
                      <TrendingUp className="w-5 h-5 text-accent" />
                    </div>
                    <p className="text-xs text-ink-muted uppercase tracking-wider mb-1">{t('business.interest')}</p>
                    <p className="text-sm font-semibold text-accent">{biz.treatmentStatus.interest}</p>
                  </div>
                )}
                {biz.treatmentStatus.businessExistence && (
                  <div className="bg-surface-overlay rounded-xl p-4 text-center">
                    <div className="w-10 h-10 rounded-full bg-surface-sunken flex items-center justify-center mx-auto mb-2">
                      <Building2 className="w-5 h-5 text-ink-muted" />
                    </div>
                    <p className="text-xs text-ink-muted uppercase tracking-wider mb-1">{t('business.exists')}</p>
                    <p className="text-sm font-semibold text-ink">{biz.treatmentStatus.businessExistence}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Column - Comments & Notes */}
        <div className="space-y-6">
          {/* Comments Section */}
          <div className="card overflow-hidden">
            <div className="p-4 border-b border-surface-border bg-surface-overlay/50">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-ink flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-accent" />
                  {t('business.comments')}
                </h3>
                <span className="text-xs px-2 py-1 bg-accent/10 text-accent rounded-full">
                  {comments.length}
                </span>
              </div>
            </div>

            <div className="p-4">
              {/* Add Comment Form */}
              <form
                onSubmit={e => {
                  e.preventDefault();
                  if (!commentText.trim()) return;
                  addComment.mutate({ businessId: id, text: commentText.trim() });
                  setCommentText('');
                }}
                className="flex gap-2 mb-4"
              >
                <input
                  value={commentText}
                  onChange={e => setCommentText(e.target.value)}
                  placeholder={t('business.addComment')}
                  className="input flex-1 text-sm"
                />
                <button 
                  type="submit" 
                  disabled={addComment.isPending || !commentText.trim()}
                  className="btn-primary px-3 disabled:opacity-50"
                >
                  {addComment.isPending ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </form>

              {/* Comments List */}
              <div className="space-y-3 max-h-[400px] overflow-y-auto">
                {comments.length === 0 ? (
                  <div className="text-center py-8">
                    <MessageSquare className="w-8 h-8 text-ink-faint mx-auto mb-2" />
                    <p className="text-sm text-ink-muted">{t('business.noComments')}</p>
                    <p className="text-xs text-ink-faint">{t('business.firstComment')}</p>
                  </div>
                ) : (
                  comments.map((c: Record<string, unknown>) => (
                    <div key={c._id as string} className="group">
                      <div className="bg-surface-sunken rounded-xl p-3 hover:bg-surface-overlay transition-colors">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-gradient-accent flex items-center justify-center text-xs font-bold text-white">
                              {((c.authorId as Record<string, string>)?.fullName ?? 'U').charAt(0)}
                            </div>
                            <span className="text-sm font-medium text-ink">
                              {(c.authorId as Record<string, string>)?.fullName ?? t('common.none')}
                            </span>
                          </div>
                          <span className="text-2xs text-ink-faint">
                            {formatRelative(c.createdAt as string)}
                          </span>
                        </div>
                        <p className="text-sm text-ink-muted pl-8">{c.text as string}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Notes Section */}
          <div className="card overflow-hidden">
            <div className="p-4 border-b border-surface-border bg-surface-overlay/50">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-ink flex items-center gap-2">
                  <StickyNote className="w-4 h-4 text-amber-500" />
                  {t('common.notes')}
                </h3>
                <button 
                  onClick={() => setShowNoteForm(!showNoteForm)}
                  className="p-1.5 rounded-lg hover:bg-surface-sunken transition-colors"
                >
                  <Plus className={cn('w-4 h-4 transition-transform', showNoteForm && 'rotate-45')} />
                </button>
              </div>
            </div>

            <div className="p-4">
              {/* Add Note Form */}
              {showNoteForm && (
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    if (!noteTitle.trim() || !noteBody.trim()) return;
                    addNote.mutate({ businessId: id, title: noteTitle, body: noteBody });
                    setNoteTitle('');
                    setNoteBody('');
                    setShowNoteForm(false);
                  }}
                  className="space-y-2 mb-4 p-3 bg-amber-500/5 rounded-xl border border-amber-500/20 animate-scale-in"
                >
                  <input
                    value={noteTitle}
                    onChange={e => setNoteTitle(e.target.value)}
                    placeholder={t('business.noteTitle')}
                    className="input w-full text-sm"
                  />
                  <textarea
                    value={noteBody}
                    onChange={e => setNoteBody(e.target.value)}
                    placeholder={t('business.writeNote')}
                    rows={3}
                    className="input w-full text-sm resize-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button 
                      type="button" 
                      onClick={() => setShowNoteForm(false)}
                      className="btn-secondary text-xs px-3 py-1.5"
                    >
                      {t('common.cancel')}
                    </button>
                    <button 
                      type="submit" 
                      disabled={addNote.isPending || !noteTitle.trim() || !noteBody.trim()}
                      className="btn-primary text-xs px-3 py-1.5"
                    >
                      {addNote.isPending ? t('common.saving') : t('common.saveNote')}
                    </button>
                  </div>
                </form>
              )}

              {/* Notes List */}
              <div className="space-y-3 max-h-[400px] overflow-y-auto">
                {notes.length === 0 ? (
                  <div className="text-center py-8">
                    <StickyNote className="w-8 h-8 text-ink-faint mx-auto mb-2" />
                    <p className="text-sm text-ink-muted">{t('business.noNotes')}</p>
                    <p className="text-xs text-ink-faint">{t('business.addNoteHint')}</p>
                  </div>
                ) : (
                  notes.map((n: Record<string, unknown>) => (
                    <div 
                      key={n._id as string} 
                      className="bg-surface-sunken rounded-xl p-4 border-l-4 border-amber-500/50 hover:border-amber-500 transition-colors group"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h4 className="text-sm font-semibold text-ink">{n.title as string}</h4>
                        <button className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-surface-overlay transition-all">
                          <MoreHorizontal className="w-4 h-4 text-ink-faint" />
                        </button>
                      </div>
                      <p className="text-sm text-ink-muted mb-3">{n.body as string}</p>
                      <p className="text-2xs text-ink-faint flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {formatRelative(n.createdAt as string)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Quick Info Card */}
          <div className="card p-4">
            <h3 className="text-sm font-semibold text-ink-muted uppercase tracking-wider mb-3 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4" />
              {t('import.title')}
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-ink-faint">{t('import.batch')}</span>
                <span className="text-ink font-mono text-xs">{importBatch?.batchId || t('common.manual')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-faint">{t('common.created')}</span>
                <span className="text-ink">{formatRelative(biz.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-faint">{t('common.updated')}</span>
                <span className="text-ink">{formatRelative(biz.updatedAt)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* Promote to Client Dialog */}
      <PromoteToClientDialog
        open={promoteDialogOpen}
        business={biz}
        onClose={() => setPromoteDialogOpen(false)}
        onSuccess={(clientId) => router.push(`/clients/${clientId}`)}
      />

      {whatsappChatOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setWhatsappChatOpen(false)}>
          <div className="w-full max-w-lg mx-4 rounded-xl overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <InlineWhatsAppChat
              phone={(biz.phoneNumbers as string[])?.[0] || ''}
              contactName={biz.name as string || ''}
              hasSession={true}
              onClose={() => setWhatsappChatOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
