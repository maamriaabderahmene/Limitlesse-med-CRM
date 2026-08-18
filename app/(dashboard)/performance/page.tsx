'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAnalytics } from '@/hooks/useAnalytics';
import { cn } from '@/lib/utils';
import {
  BarChart3,
  TrendingUp,
  Users,
  Building2,
  Phone,
  Activity,
  Target,
  Zap,
  Clock,
  Award,
  ChevronRight,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  AreaChart,
  Area,
} from 'recharts';

const CHART_COLORS = {
  cyan: '#06b6d4',
  blue: '#3b82f6',
  green: '#10b981',
  amber: '#f59e0b',
  red: '#ef4444',
  purple: '#8b5cf6',
  slate: '#64748b',
};

const CHART_COLORS_ARRAY = Object.values(CHART_COLORS);

export default function PerformancePage() {
  const { t } = useTranslation();
  const [timeRange, setTimeRange] = useState('thisWeek');
  const { data, isLoading } = useAnalytics(timeRange);
  const analytics = data?.data;

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        {/* Header skeleton */}
        <div className="flex items-center justify-between">
          <div className="h-8 w-64 shimmer rounded-lg" />
          <div className="h-10 w-40 shimmer rounded-lg" />
        </div>
        
        {/* Welcome banner skeleton */}
        <div className="h-32 shimmer rounded-2xl" />
        
        {/* KPI cards skeleton */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="card p-5 space-y-3">
              <div className="flex justify-between">
                <div className="h-4 w-20 shimmer rounded" />
                <div className="h-10 w-10 shimmer rounded-xl" />
              </div>
              <div className="h-9 w-24 shimmer rounded" />
              <div className="h-8 w-full shimmer rounded" />
            </div>
          ))}
        </div>
        
        {/* Charts skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card p-6 h-96 shimmer rounded-xl" />
          <div className="card p-6 h-96 shimmer rounded-xl" />
        </div>
      </div>
    );
  }

  const kpis = analytics?.kpis;
  const topWorkers = analytics?.topWorkers ?? [];
  const interestDist = analytics?.interestDistribution ?? [];

  // Generate fake sparkline data for demo
  const generateSparkline = (base: number) => 
    Array.from({ length: 7 }, () => base * (0.7 + Math.random() * 0.6));

  const kpiCards = [
    {
      label: t('performance.totalBusinesses'),
      value: kpis?.totalBusinesses ?? 0,
      icon: Building2,
      color: 'cyan' as const,
      sparkline: generateSparkline(kpis?.totalBusinesses ?? 100),
      trend: 'up' as const,
      trendValue: '+12.5%',
    },
    {
      label: t('performance.untreatedLeads'),
      value: kpis?.untreated ?? 0,
      icon: Activity,
      color: 'amber' as const,
      sparkline: generateSparkline(kpis?.untreated ?? 50),
      trend: 'down' as const,
      trendValue: '-8.3%',
    },
    {
      label: t('performance.inProgress'),
      value: kpis?.inProgress ?? 0,
      icon: Target,
      color: 'blue' as const,
      sparkline: generateSparkline(kpis?.inProgress ?? 30),
      trend: 'up' as const,
      trendValue: '+23.1%',
    },
    {
      label: t('performance.treatedToday'),
      value: kpis?.treated ?? 0,
      icon: Phone,
      color: 'green' as const,
      sparkline: generateSparkline(kpis?.treated ?? 20),
      trend: 'up' as const,
      trendValue: '+15.7%',
    },
    {
      label: t('performance.activeWorkers'),
      value: kpis?.activeWorkers ?? 0,
      icon: Users,
      color: 'purple' as const,
      sparkline: generateSparkline(kpis?.activeWorkers ?? 5),
      trend: 'neutral' as const,
      trendValue: '0%',
    },
  ];

  const getTimeRangeLabel = () => {
    switch (timeRange) {
      case 'today': return t('time.today');
      case 'thisWeek': return t('time.thisWeek');
      case 'thisMonth': return t('time.thisMonth');
      default: return t('time.thisWeek');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="animate-slide-up">
          <h1 className="text-2xl font-bold text-ink flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-accent flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-white" />
            </div>
            {t('performance.dashboard')}
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            {t('performance.description')}
          </p>
        </div>
        
        <div className="flex items-center gap-3 animate-slide-up stagger-1">
          <select
            value={timeRange}
            onChange={e => setTimeRange(e.target.value)}
            className="input w-40"
          >
            <option value="today">{t('time.today')}</option>
            <option value="thisWeek">{t('time.thisWeek')}</option>
            <option value="thisMonth">{t('time.thisMonth')}</option>
          </select>
        </div>
      </div>

      {/* Welcome Banner */}
      <div className="card-interactive p-6 relative overflow-hidden animate-slide-up stagger-2">
        <div className="absolute inset-0 bg-gradient-accent opacity-5" />
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-glow opacity-30" />
        
        <div className="relative flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Zap className="w-5 h-5 text-accent" />
              <span className="text-sm font-semibold text-accent">{t('performance.insights')}</span>
            </div>
            <h2 className="text-xl font-bold text-ink mb-1">
              {t('performance.overview', { range: getTimeRangeLabel() })}
            </h2>
            <p className="text-sm text-ink-muted max-w-md">
              {(kpis?.treated ?? 0) > 10 ? t('performance.aboveAverage') : t('performance.atAverage')}
              {(kpis?.untreated ?? 0) > 20 && t('performance.reduceBacklog')}
            </p>
          </div>
          
          <div className="hidden md:flex items-center gap-4">
            <div className="text-center">
              <div className="text-3xl font-bold text-gradient">
                {Math.round(((kpis?.treated ?? 0) / Math.max(kpis?.totalBusinesses ?? 1, 1)) * 100)}%
              </div>
              <div className="text-xs text-ink-faint">{t('performance.conversionRate')}</div>
            </div>
            <div className="w-px h-12 bg-surface-border" />
            <div className="text-center">
              <div className="text-3xl font-bold text-ink">
                {kpis?.activeWorkers ?? 0}
              </div>
              <div className="text-xs text-ink-faint">{t('performance.onlineNow')}</div>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {kpiCards.map((kpi, index) => (
          <EnhancedKpiCard
            key={kpi.label}
            {...kpi}
            className={`animate-slide-up stagger-${index + 2}`}
          />
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Workers Chart */}
        <div className="card p-6 animate-slide-up stagger-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-base font-semibold text-ink flex items-center gap-2">
                <Award className="w-4 h-4 text-accent" />
                {t('performance.topPerformers')}
              </h3>
              <p className="text-xs text-ink-faint mt-0.5">{t('performance.rankedByCalls')}</p>
            </div>
            <button className="btn-ghost text-xs flex items-center gap-1">
              {t('common.viewAll')} <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          
          {topWorkers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-16 h-16 rounded-2xl bg-surface-overlay flex items-center justify-center mb-4">
                <Users className="w-8 h-8 text-ink-faint" />
              </div>
              <p className="text-sm text-ink-muted">{t('performance.noCallData')}</p>
              <p className="text-xs text-ink-faint mt-1">{t('performance.callDataHint')}</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={topWorkers} layout="vertical">
                <CartesianGrid 
                  strokeDasharray="3 3" 
                  stroke="var(--surface-border)" 
                  horizontal={true}
                  vertical={false}
                />
                <XAxis 
                  type="number" 
                  tick={{ fill: 'var(--ink-muted)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--surface-border)' }}
                />
                <YAxis 
                  type="category"
                  dataKey="workerName" 
                  tick={{ fill: 'var(--ink)', fontSize: 12, fontWeight: 500 }}
                  width={100}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface-raised)',
                    border: '1px solid var(--surface-border)',
                    borderRadius: '12px',
                    color: 'var(--ink)',
                    fontSize: 13,
                    boxShadow: 'var(--shadow-lg)',
                  }}
                  cursor={{ fill: 'var(--accent-muted)' }}
                />
                <Bar 
                  dataKey="callCount" 
                  fill="url(#barGradient)" 
                  radius={[0, 6, 6, 0]}
                  barSize={24}
                />
                <defs>
                  <linearGradient id="barGradient" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor={CHART_COLORS.cyan} />
                    <stop offset="100%" stopColor={CHART_COLORS.blue} />
                  </linearGradient>
                </defs>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Interest Distribution */}
        <div className="card p-6 animate-slide-up stagger-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-base font-semibold text-ink flex items-center gap-2">
                <Target className="w-4 h-4 text-accent" />
                {t('performance.interestDistribution')}
              </h3>
              <p className="text-xs text-ink-faint mt-0.5">{t('performance.interestBreakdown')}</p>
            </div>
          </div>
          
          {interestDist.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-16 h-16 rounded-2xl bg-surface-overlay flex items-center justify-center mb-4">
                <BarChart3 className="w-8 h-8 text-ink-faint" />
              </div>
              <p className="text-sm text-ink-muted">{t('performance.noInterestData')}</p>
              <p className="text-xs text-ink-faint mt-1">{t('performance.interestDataHint')}</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={interestDist.map((d: Record<string, unknown>) => ({ 
                    name: d._id as string, 
                    value: d.count as number 
                  }))}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={4}
                  dataKey="value"
                  label={({ name, percent }: { name?: string; percent?: number }) =>
                    `${name ?? ''} ${((percent ?? 0) * 100).toFixed(0)}%`
                  }
                  labelLine={{ stroke: 'var(--ink-faint)', strokeWidth: 1 }}
                >
                  {interestDist.map((_: unknown, idx: number) => (
                    <Cell 
                      key={idx} 
                      fill={CHART_COLORS_ARRAY[idx % CHART_COLORS_ARRAY.length]}
                      style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.1))' }}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface-raised)',
                    border: '1px solid var(--surface-border)',
                    borderRadius: '12px',
                    color: 'var(--ink)',
                    boxShadow: 'var(--shadow-lg)',
                  }}
                />
                <Legend
                  formatter={(value: string) => (
                    <span className="text-ink text-xs font-medium">{value}</span>
                  )}
                  iconType="circle"
                  iconSize={8}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Activity Timeline Section */}
      <div className="card p-6 animate-slide-up">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-base font-semibold text-ink flex items-center gap-2">
              <Clock className="w-4 h-4 text-accent" />
              {t('performance.weeklyActivity')}
            </h3>
            <p className="text-xs text-ink-faint mt-0.5">{t('performance.callVolume')}</p>
          </div>
        </div>
        
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart 
            data={[
              { day: 'Mon', calls: 45 },
              { day: 'Tue', calls: 52 },
              { day: 'Wed', calls: 38 },
              { day: 'Thu', calls: 65 },
              { day: 'Fri', calls: 48 },
              { day: 'Sat', calls: 28 },
              { day: 'Sun', calls: 15 },
            ]}
          >
            <defs>
              <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CHART_COLORS.cyan} stopOpacity={0.3} />
                <stop offset="100%" stopColor={CHART_COLORS.cyan} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid 
              strokeDasharray="3 3" 
              stroke="var(--surface-border)" 
              vertical={false}
            />
            <XAxis 
              dataKey="day" 
              tick={{ fill: 'var(--ink-muted)', fontSize: 12 }}
              axisLine={{ stroke: 'var(--surface-border)' }}
              tickLine={false}
            />
            <YAxis 
              tick={{ fill: 'var(--ink-muted)', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--surface-raised)',
                border: '1px solid var(--surface-border)',
                borderRadius: '12px',
                color: 'var(--ink)',
                boxShadow: 'var(--shadow-lg)',
              }}
            />
            <Area 
              type="monotone" 
              dataKey="calls" 
              stroke={CHART_COLORS.cyan}
              strokeWidth={2}
              fill="url(#areaGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// Enhanced KPI Card Component
interface EnhancedKpiCardProps {
  label: string;
  value: number;
  icon: React.ElementType;
  color: 'cyan' | 'green' | 'amber' | 'red' | 'blue' | 'purple';
  sparkline?: number[];
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  className?: string;
}

function EnhancedKpiCard({
  label,
  value,
  icon: Icon,
  color,
  sparkline,
  trend,
  trendValue,
  className,
}: EnhancedKpiCardProps) {
  const colorMap = {
    cyan: { main: '#06b6d4', bg: 'bg-cyan-500/10', text: 'text-cyan-500' },
    green: { main: '#10b981', bg: 'bg-emerald-500/10', text: 'text-emerald-500' },
    amber: { main: '#f59e0b', bg: 'bg-amber-500/10', text: 'text-amber-500' },
    red: { main: '#ef4444', bg: 'bg-red-500/10', text: 'text-red-500' },
    blue: { main: '#3b82f6', bg: 'bg-blue-500/10', text: 'text-blue-500' },
    purple: { main: '#8b5cf6', bg: 'bg-purple-500/10', text: 'text-purple-500' },
  };

  const colors = colorMap[color];

  return (
    <div className={cn(
      'card-hover p-5 relative overflow-hidden group',
      className
    )}>
      {/* Glow effect */}
      <div 
        className="absolute top-0 right-0 w-24 h-24 rounded-full opacity-20 blur-2xl transition-opacity group-hover:opacity-40"
        style={{ background: colors.main }}
      />
      
      <div className="relative">
        <div className="flex items-start justify-between mb-3">
          <span className="text-xs font-medium text-ink-muted">{label}</span>
          <div className={cn(
            'w-9 h-9 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110',
            colors.bg
          )}>
            <Icon className={cn('w-4 h-4', colors.text)} />
          </div>
        </div>
        
        <div className={cn('text-2xl font-bold', colors.text)}>
          {value.toLocaleString()}
        </div>

        {/* Mini Sparkline */}
        {sparkline && sparkline.length > 1 && (
          <div className="mt-3 h-8 opacity-50 group-hover:opacity-80 transition-opacity">
            <MiniSparkline data={sparkline} color={colors.main} />
          </div>
        )}

        {/* Trend */}
        {trend && trendValue && (
          <div className="mt-2 flex items-center gap-1.5">
            <span className={cn(
              'inline-flex items-center gap-0.5 text-xs font-semibold px-1.5 py-0.5 rounded',
              trend === 'up' && 'bg-emerald-500/10 text-emerald-500',
              trend === 'down' && 'bg-red-500/10 text-red-500',
              trend === 'neutral' && 'bg-slate-500/10 text-slate-500',
            )}>
              {trend === 'up' && <TrendingUp className="w-3 h-3" />}
              {trend === 'down' && <TrendingUp className="w-3 h-3 rotate-180" />}
              {trendValue}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// Mini Sparkline Component
function MiniSparkline({ data, color }: { data: number[]; color: string }) {
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;

  const points = data
    .map((value, i) => {
      const x = (i / (data.length - 1)) * 100;
      const y = 100 - ((value - min) / range) * 100;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
      <defs>
        <linearGradient id={`sparkline-${color}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <polygon
        points={`0,100 ${points} 100,100`}
        fill={`url(#sparkline-${color})`}
      />
    </svg>
  );
}
