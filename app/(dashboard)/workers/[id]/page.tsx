'use client';

import { useParams, useRouter } from 'next/navigation';
import { useUserDetail } from '@/hooks/useUsers';
import { useSessions } from '@/hooks/useSessions';
import { useBusinesses } from '@/hooks/useBusinesses';
import { cn } from '@/lib/utils';
import { useState, useMemo } from 'react';
import { format, subDays, isWithinInterval, startOfDay, endOfDay } from 'date-fns';
import { ErrorState } from '@/components/organisms';
import {
  User,
  Mail,
  Radio,
  Clock,
  Calendar,
  Building2,
  PhoneCall,
  TrendingUp,
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  BarChart3,
  Target,
  Zap,
  Award,
  Timer,
  CheckCircle,
  RefreshCw,
  Flame,
  ThermometerSun,
  Snowflake,
  ChevronRight,
} from 'lucide-react';

// Date range options
const DATE_RANGES = [
  { label: 'Today', value: 'today', days: 0 },
  { label: 'Last 7 days', value: '7days', days: 7 },
  { label: 'Last 30 days', value: '30days', days: 30 },
  { label: 'Last 90 days', value: '90days', days: 90 },
  { label: 'All time', value: 'all', days: null },
];

// Performance tier calculation
function getPerformanceTier(rate: number): { label: string; color: string; bg: string; icon: React.ElementType } {
  if (rate >= 80) return { label: 'Exceptional', color: 'text-emerald-500', bg: 'bg-emerald-500/10', icon: Flame };
  if (rate >= 60) return { label: 'Strong', color: 'text-cyan-500', bg: 'bg-cyan-500/10', icon: ThermometerSun };
  if (rate >= 40) return { label: 'Average', color: 'text-amber-500', bg: 'bg-amber-500/10', icon: Target };
  return { label: 'Needs Improvement', color: 'text-red-500', bg: 'bg-red-500/10', icon: Snowflake };
}

// Skeleton loader
function Skeleton({ className }: { className?: string }) {
  return <div className={cn('shimmer rounded', className)} />;
}

// Stat card component
function StatCard({ 
  icon: Icon, 
  label, 
  value, 
  subValue,
  color = 'accent',
  trend,
}: { 
  icon: React.ElementType;
  label: string;
  value: string | number;
  subValue?: string;
  color?: 'accent' | 'success' | 'warning' | 'danger' | 'blue' | 'purple';
  trend?: { value: number; positive: boolean };
}) {
  const colorClasses = {
    accent: 'bg-accent/10 text-accent',
    success: 'bg-emerald-500/10 text-emerald-500',
    warning: 'bg-amber-500/10 text-amber-500',
    danger: 'bg-red-500/10 text-red-500',
    blue: 'bg-blue-500/10 text-blue-500',
    purple: 'bg-purple-500/10 text-purple-500',
  };

  return (
    <div className="bg-surface-overlay rounded-2xl p-5 border border-surface-border hover:border-accent/30 transition-colors group">
      <div className="flex items-start justify-between mb-3">
        <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', colorClasses[color])}>
          <Icon className="w-5 h-5" />
        </div>
        {trend && (
          <div className={cn(
            'flex items-center gap-1 text-xs font-medium',
            trend.positive ? 'text-emerald-500' : 'text-red-500'
          )}>
            <TrendingUp className={cn('w-3 h-3', !trend.positive && 'rotate-180')} />
            {trend.value}%
          </div>
        )}
      </div>
      <p className="text-2xl font-bold text-ink mb-1">{value}</p>
      <p className="text-xs text-ink-muted uppercase tracking-wider">{label}</p>
      {subValue && (
        <p className="text-xs text-ink-faint mt-1">{subValue}</p>
      )}
    </div>
  );
}

// Session timeline item with gradient line
function SessionItem({ session, isLast }: { session: Record<string, unknown>; isLast: boolean }) {
  const isActive = session.isPresent as boolean;
  const startTime = new Date(session.startedAt as string);
  const endTime = session.endedAt ? new Date(session.endedAt as string) : null;
  const duration = endTime 
    ? Math.round((endTime.getTime() - startTime.getTime()) / (1000 * 60)) 
    : Math.round((Date.now() - startTime.getTime()) / (1000 * 60));

  return (
    <div className="relative group animate-fade-in">
      {!isLast && (
        <>
          {/* Gradient timeline line */}
          <div 
            className="absolute left-5 top-14 bottom-0 w-0.5 rounded-full" 
            style={{
              background: isActive 
                ? 'linear-gradient(180deg, #10b981 0%, #06b6d4 100%)'
                : 'linear-gradient(180deg, var(--surface-border) 0%, var(--surface-border) 100%)',
              opacity: isActive ? 0.6 : 0.3,
            }}
          />
          {/* Glow effect for active */}
          {isActive && (
            <div 
              className="absolute left-4 top-14 bottom-0 w-2 rounded-full blur-sm" 
              style={{
                background: 'linear-gradient(180deg, #10b981 0%, #06b6d4 100%)',
                opacity: 0.2,
              }}
            />
          )}
        </>
      )}
      
      <div className={cn(
        'flex gap-4 p-4 rounded-xl transition-all duration-300',
        'hover:bg-gradient-to-r hover:from-surface-sunken/50 hover:to-transparent',
        'border border-transparent hover:border-surface-border'
      )}>
        {/* Status indicator with animation */}
        <div className="relative flex-shrink-0">
          <div className={cn(
            'w-10 h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110',
            isActive ? 'bg-emerald-500/10' : 'bg-surface-sunken'
          )}>
            {isActive ? (
              <Radio className="w-5 h-5 text-emerald-500 animate-pulse" />
            ) : (
              <Clock className="w-5 h-5 text-ink-faint" />
            )}
          </div>
          {/* Connection dot */}
          <div className={cn(
            'absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full',
            isActive 
              ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' 
              : 'bg-surface-border'
          )} />
        </div>
        
        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between">
            <div>
              <p className={cn(
                'text-sm font-semibold transition-colors',
                isActive ? 'text-emerald-500' : 'text-ink'
              )}>
                {isActive ? 'Active Session' : 'Completed Session'}
              </p>
              <p className="text-xs text-ink-muted mt-0.5">
                {format(startTime, 'MMM d, yyyy • h:mm a')}
                {endTime && ` — ${format(endTime, 'h:mm a')}`}
              </p>
            </div>
            <div className={cn(
              'text-xs px-3 py-1.5 rounded-lg font-medium',
              isActive 
                ? 'bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 text-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.2)]' 
                : 'bg-surface-sunken text-ink-faint'
            )}>
              {isActive ? '● Live' : `${duration} min`}
            </div>
          </div>
          
          {/* Session stats with gradient bar */}
          <div className="mt-3 p-3 bg-surface-overlay rounded-lg border border-surface-border">
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-500/10 flex items-center justify-center">
                  <PhoneCall className="w-3.5 h-3.5 text-blue-500" />
                </div>
                <div>
                  <p className="text-xs text-ink-faint">Calls</p>
                  <p className="text-sm font-bold text-ink">{session.callsLogged as number}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-purple-500/10 flex items-center justify-center">
                  <Timer className="w-3.5 h-3.5 text-purple-500" />
                </div>
                <div>
                  <p className="text-xs text-ink-faint">Duration</p>
                  <p className="text-sm font-bold text-ink">{duration}m</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Business item in the list
function BusinessItem({ business }: { business: Record<string, unknown> }) {
  const statusColors = {
    UNTREATED: 'bg-amber-500/10 text-amber-500',
    IN_PROGRESS: 'bg-blue-500/10 text-blue-500',
    TREATED: 'bg-emerald-500/10 text-emerald-500',
    ARCHIVED: 'bg-gray-500/10 text-gray-500',
  };

  return (
    <div className="flex items-center justify-between p-3 rounded-xl hover:bg-surface-sunken/50 transition-colors group">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-surface-sunken flex items-center justify-center flex-shrink-0">
          <Building2 className="w-4 h-4 text-ink-muted" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink truncate">{business.businessName as string}</p>
          <p className="text-xs text-ink-faint">Wilaya {business.wilayaCode as string}</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className={cn(
          'text-xs px-2 py-1 rounded-full',
          statusColors[business.status as keyof typeof statusColors] || statusColors.ARCHIVED
        )}>
          {(business.status as string)?.replace('_', ' ')}
        </span>
        <ChevronRight className="w-4 h-4 text-ink-faint opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
    </div>
  );
}

export default function WorkerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, isLoading, isError, error, refetch, isFetching } = useUserDetail(id);
  const { data: sessionsData } = useSessions({ userId: id });
  const { data: assignedBizData } = useBusinesses({ assignedTo: id, limit: 100 });

  const [dateRange, setDateRange] = useState('30days');
  const [showDateDropdown, setShowDateDropdown] = useState(false);
  const [businessFilter, setBusinessFilter] = useState<'all' | 'treated' | 'untreated' | 'progress'>('all');

  // Filter sessions by date range
  const filteredSessions = useMemo(() => {
    const sessions = sessionsData?.data ?? [];
    const selectedRange = DATE_RANGES.find(r => r.value === dateRange);
    
    if (!selectedRange || selectedRange.days === null) return sessions;
    
    const startDate = startOfDay(subDays(new Date(), selectedRange.days));
    const endDate = endOfDay(new Date());
    
    return sessions.filter((s: Record<string, unknown>) => {
      const sessionDate = new Date(s.startedAt as string);
      return isWithinInterval(sessionDate, { start: startDate, end: endDate });
    });
  }, [sessionsData, dateRange]);

  // Calculate stats based on filtered sessions
  const stats = useMemo(() => {
    const sessions = filteredSessions;
    const businesses = assignedBizData?.data ?? [];
    
    const totalCalls = sessions.reduce((sum: number, s: Record<string, unknown>) => 
      sum + (s.callsLogged as number || 0), 0);
    
    const totalMinutes = sessions.reduce((sum: number, s: Record<string, unknown>) => {
      const start = new Date(s.startedAt as string).getTime();
      const end = s.endedAt ? new Date(s.endedAt as string).getTime() : Date.now();
      return sum + Math.round((end - start) / (1000 * 60));
    }, 0);
    
    const treatedCount = businesses.filter((b: Record<string, unknown>) => b.status === 'TREATED').length;
    const inProgressCount = businesses.filter((b: Record<string, unknown>) => b.status === 'IN_PROGRESS').length;
    const untreatedCount = businesses.filter((b: Record<string, unknown>) => b.status === 'UNTREATED').length;
    const treatmentRate = businesses.length > 0 
      ? Math.round((treatedCount / businesses.length) * 100) 
      : 0;
    
    const avgCallsPerSession = sessions.length > 0 
      ? Math.round(totalCalls / sessions.length) 
      : 0;
    
    const avgSessionDuration = sessions.length > 0 
      ? Math.round(totalMinutes / sessions.length) 
      : 0;

    return {
      totalCalls,
      totalMinutes,
      totalHours: Math.round(totalMinutes / 60),
      sessionsCount: sessions.length,
      treatedCount,
      inProgressCount,
      untreatedCount,
      totalAssigned: businesses.length,
      treatmentRate,
      avgCallsPerSession,
      avgSessionDuration,
    };
  }, [filteredSessions, assignedBizData]);

  // Filter businesses
  const filteredBusinesses = useMemo(() => {
    const businesses = assignedBizData?.data ?? [];
    if (businessFilter === 'all') return businesses;
    const statusMap = {
      treated: 'TREATED',
      untreated: 'UNTREATED',
      progress: 'IN_PROGRESS',
    };
    return businesses.filter((b: Record<string, unknown>) => b.status === statusMap[businessFilter]);
  }, [assignedBizData, businessFilter]);

  const performanceTier = getPerformanceTier(stats.treatmentRate);
  const TierIcon = performanceTier.icon;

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
            <Skeleton className="h-48 rounded-2xl" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-32 rounded-2xl" />)}
            </div>
          </div>
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </div>
    );
  }

  // Error state - using enhanced ErrorState component
  if (isError) {
    return (
      <div className="animate-fade-in">
        <ErrorState
          title="Error Loading Worker"
          message={(error as Error)?.message || 'Failed to load worker details'}
          errorType="server"
          onRetry={() => refetch()}
          showBack
          showHome={false}
          error={error as Error}
        />
      </div>
    );
  }

  const worker = data?.data;
  if (!worker) {
    return (
      <div className="card p-8 text-center animate-fade-in">
        <div className="w-16 h-16 rounded-2xl bg-surface-sunken flex items-center justify-center mx-auto mb-4">
          <User className="w-8 h-8 text-ink-faint" />
        </div>
        <h2 className="text-xl font-bold text-ink mb-2">Worker Not Found</h2>
        <p className="text-ink-muted mb-6">The worker you&apos;re looking for doesn&apos;t exist.</p>
        <button onClick={() => router.push('/workers')} className="btn-secondary">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Workers
        </button>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      {/* Top Navigation */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => router.push('/workers')}
            className="p-2.5 rounded-xl bg-surface-overlay hover:bg-surface-sunken transition-colors group"
          >
            <ArrowLeft className="w-5 h-5 text-ink-muted group-hover:text-ink transition-colors" />
          </button>
          <div className="flex items-center gap-4">
            {/* Avatar */}
            <div className="w-14 h-14 rounded-2xl bg-gradient-accent flex items-center justify-center text-white text-xl font-bold shadow-lg shadow-accent/25">
              {worker.fullName.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-ink">{worker.fullName}</h1>
                <div className={cn(
                  'flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium',
                  worker.isPresent
                    ? 'bg-emerald-500/10 text-emerald-500'
                    : 'bg-surface-overlay text-ink-faint'
                )}>
                  <Radio className={cn('w-3.5 h-3.5', worker.isPresent && 'animate-pulse')} />
                  {worker.isPresent ? 'Online' : 'Offline'}
                </div>
              </div>
              <div className="flex items-center gap-4 mt-1 text-sm text-ink-muted">
                <span className="flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5" />
                  {worker.email}
                </span>
                <span className={cn(
                  'px-2 py-0.5 rounded-full text-xs font-medium',
                  worker.role === 'ADMIN' ? 'bg-purple-500/10 text-purple-500' :
                  worker.role === 'CC' ? 'bg-blue-500/10 text-blue-500' :
                  'bg-emerald-500/10 text-emerald-500'
                )}>
                  {worker.role}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isFetching && (
            <div className="flex items-center gap-2 text-xs text-ink-faint">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              Syncing...
            </div>
          )}
          
          {/* Date Range Selector */}
          <div className="relative">
            <button 
              onClick={() => setShowDateDropdown(!showDateDropdown)}
              className="flex items-center gap-2 px-4 py-2.5 bg-surface-overlay border border-surface-border rounded-xl hover:border-accent/30 transition-colors"
            >
              <Calendar className="w-4 h-4 text-ink-muted" />
              <span className="text-sm text-ink">{DATE_RANGES.find(r => r.value === dateRange)?.label}</span>
              <ChevronDown className={cn('w-4 h-4 text-ink-faint transition-transform', showDateDropdown && 'rotate-180')} />
            </button>
            
            {showDateDropdown && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowDateDropdown(false)} />
                <div className="absolute right-0 top-full mt-2 w-48 bg-surface-raised border border-surface-border rounded-xl shadow-xl z-50 overflow-hidden animate-scale-in">
                  {DATE_RANGES.map((range) => (
                    <button
                      key={range.value}
                      onClick={() => { setDateRange(range.value); setShowDateDropdown(false); }}
                      className={cn(
                        'w-full px-4 py-2.5 text-left text-sm transition-colors',
                        dateRange === range.value 
                          ? 'bg-accent/10 text-accent' 
                          : 'text-ink-muted hover:bg-surface-sunken hover:text-ink'
                      )}
                    >
                      {range.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Deactivated Warning */}
      {!worker.isActive && (
        <div className="mb-6 p-4 bg-danger/10 border border-danger/20 rounded-xl flex items-center gap-3 animate-scale-in">
          <AlertCircle className="w-5 h-5 text-danger flex-shrink-0" />
          <p className="text-sm text-danger">This worker account has been deactivated and cannot log in.</p>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Stats & Sessions */}
        <div className="lg:col-span-2 space-y-6">
          {/* Performance Overview Card */}
          <div className="card overflow-hidden">
            <div className="h-2 bg-gradient-to-r from-accent via-cyan-400 to-purple-500" />
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-semibold text-ink flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-accent" />
                  Performance Overview
                </h2>
                <div className={cn(
                  'flex items-center gap-2 px-4 py-2 rounded-xl',
                  performanceTier.bg
                )}>
                  <TierIcon className={cn('w-4 h-4', performanceTier.color)} />
                  <span className={cn('text-sm font-semibold', performanceTier.color)}>
                    {performanceTier.label}
                  </span>
                </div>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard
                  icon={PhoneCall}
                  label="Total Calls"
                  value={stats.totalCalls}
                  subValue={`${stats.avgCallsPerSession} avg/session`}
                  color="blue"
                />
                <StatCard
                  icon={Timer}
                  label="Hours Worked"
                  value={stats.totalHours}
                  subValue={`${stats.sessionsCount} sessions`}
                  color="purple"
                />
                <StatCard
                  icon={CheckCircle}
                  label="Treated"
                  value={stats.treatedCount}
                  subValue={`of ${stats.totalAssigned} assigned`}
                  color="success"
                />
                <StatCard
                  icon={Target}
                  label="Treatment Rate"
                  value={`${stats.treatmentRate}%`}
                  color="accent"
                />
              </div>

              {/* Treatment Progress Bar */}
              <div className="mt-6 p-4 bg-surface-overlay rounded-xl">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-sm font-medium text-ink">Treatment Progress</span>
                  <span className="text-sm text-ink-muted">
                    {stats.treatedCount} / {stats.totalAssigned}
                  </span>
                </div>
                <div className="h-3 bg-surface-sunken rounded-full overflow-hidden flex">
                  {stats.totalAssigned > 0 && (
                    <>
                      <div 
                        className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-500"
                        style={{ width: `${(stats.treatedCount / stats.totalAssigned) * 100}%` }}
                      />
                      <div 
                        className="h-full bg-gradient-to-r from-blue-500 to-blue-400 transition-all duration-500"
                        style={{ width: `${(stats.inProgressCount / stats.totalAssigned) * 100}%` }}
                      />
                      <div 
                        className="h-full bg-gradient-to-r from-amber-500 to-amber-400 transition-all duration-500"
                        style={{ width: `${(stats.untreatedCount / stats.totalAssigned) * 100}%` }}
                      />
                    </>
                  )}
                </div>
                <div className="flex justify-between mt-3 text-xs">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span className="text-ink-muted">Treated ({stats.treatedCount})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-blue-500" />
                    <span className="text-ink-muted">In Progress ({stats.inProgressCount})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-amber-500" />
                    <span className="text-ink-muted">Untreated ({stats.untreatedCount})</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Session Timeline */}
          <div className="card p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold text-ink flex items-center gap-2">
                <Clock className="w-5 h-5 text-accent" />
                Session History
              </h2>
              <span className="text-xs text-ink-faint">{filteredSessions.length} sessions</span>
            </div>

            {filteredSessions.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 rounded-2xl bg-surface-sunken flex items-center justify-center mx-auto mb-4">
                  <Clock className="w-8 h-8 text-ink-faint" />
                </div>
                <p className="text-ink-muted">No sessions in this period</p>
                <p className="text-xs text-ink-faint mt-1">Try selecting a different date range</p>
              </div>
            ) : (
              <div className="space-y-1 max-h-[500px] overflow-y-auto">
                {filteredSessions.slice(0, 20).map((session: Record<string, unknown>, idx: number) => (
                  <SessionItem
                    key={session._id as string}
                    session={session}
                    isLast={idx === Math.min(filteredSessions.length - 1, 19)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column - Worker Info & Assigned Businesses */}
        <div className="space-y-6">
          {/* Worker Info Card */}
          <div className="card p-6">
            <h3 className="text-sm font-semibold text-ink-muted uppercase tracking-wider mb-4 flex items-center gap-2">
              <User className="w-4 h-4" />
              Worker Details
            </h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-ink-muted">User ID</span>
                <span className="text-sm font-mono text-ink">{worker.userId}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-ink-muted">Status</span>
                <span className={cn(
                  'text-xs px-2 py-1 rounded-full',
                  worker.isActive ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'
                )}>
                  {worker.isActive ? 'Active' : 'Deactivated'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-ink-muted">Wilaya Scope</span>
                <div className="flex flex-wrap gap-1 justify-end max-w-[150px]">
                  {worker.wilayaScope?.length > 0 ? (
                    worker.wilayaScope.slice(0, 3).map((w: string) => (
                      <span key={w} className="text-xs px-2 py-0.5 bg-surface-sunken rounded-full text-ink-muted">
                        {w}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-ink-faint">None</span>
                  )}
                  {worker.wilayaScope?.length > 3 && (
                    <span className="text-xs text-ink-faint">+{worker.wilayaScope.length - 3}</span>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-ink-muted">Created</span>
                <span className="text-sm text-ink">
                  {format(new Date(worker.createdAt), 'MMM d, yyyy')}
                </span>
              </div>
            </div>
          </div>

          {/* Assigned Businesses */}
          <div className="card overflow-hidden">
            <div className="p-4 border-b border-surface-border bg-surface-overlay/50">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-ink flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-accent" />
                  Assigned Businesses
                </h3>
                <span className="text-xs px-2 py-1 bg-accent/10 text-accent rounded-full">
                  {filteredBusinesses.length}
                </span>
              </div>
              
              {/* Filter tabs */}
              <div className="flex gap-1 p-1 bg-surface-sunken rounded-lg">
                {(['all', 'treated', 'progress', 'untreated'] as const).map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setBusinessFilter(filter)}
                    className={cn(
                      'flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors',
                      businessFilter === filter
                        ? 'bg-surface-raised text-ink shadow-sm'
                        : 'text-ink-muted hover:text-ink'
                    )}
                  >
                    {filter === 'all' ? 'All' : 
                     filter === 'treated' ? 'Treated' :
                     filter === 'progress' ? 'Progress' : 'Untreated'}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 max-h-[400px] overflow-y-auto">
              {filteredBusinesses.length === 0 ? (
                <div className="text-center py-8">
                  <Building2 className="w-8 h-8 text-ink-faint mx-auto mb-2" />
                  <p className="text-sm text-ink-muted">No businesses found</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {filteredBusinesses.slice(0, 20).map((biz: Record<string, unknown>) => (
                    <BusinessItem key={biz._id as string} business={biz} />
                  ))}
                  {filteredBusinesses.length > 20 && (
                    <p className="text-xs text-center text-ink-faint py-2">
                      +{filteredBusinesses.length - 20} more
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Quick Stats Mini Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="card p-4 text-center">
              <Award className="w-6 h-6 text-amber-500 mx-auto mb-2" />
              <p className="text-xl font-bold text-ink">{stats.avgCallsPerSession}</p>
              <p className="text-xs text-ink-muted">Avg Calls/Session</p>
            </div>
            <div className="card p-4 text-center">
              <Zap className="w-6 h-6 text-purple-500 mx-auto mb-2" />
              <p className="text-xl font-bold text-ink">{stats.avgSessionDuration}m</p>
              <p className="text-xs text-ink-muted">Avg Session</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}