'use client';

import { useState, useMemo } from 'react';
import { FileDown, FileSpreadsheet, BarChart3, Activity, Star, TrendingUp, ClipboardList } from 'lucide-react';
import { useSurveyAnalytics } from '@/hooks/useSurveyAnalytics';
import { useSurveyTypes } from '@/hooks/useSurveyTypes';
import { useSurveyCsvExport, useSurveyExcelExport } from '@/hooks/useSurveyExport';
import { useColorMode } from '@/app/src/theme';
import {
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area,
} from 'recharts';

const COLORS = ['#0D5C63', '#44A1A0', '#78CDD7', '#94A3B8', '#F59E0B', '#EF4444', '#8B5CF6'];

function KpiCard({ icon: Icon, label, value, sub, color }: {
  icon: React.ElementType; label: string; value: string | number; sub?: string; color: string;
}) {
  return (
    <div className="bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E8F0] dark:border-[#1e2433] p-5 transition-all duration-200 hover:shadow-md hover:border-[#44A1A0]/30">
      <div className="flex items-start justify-between mb-3">
        <span className="text-xs font-medium text-[#64748B] dark:text-[#8b95a8] uppercase tracking-wider">{label}</span>
        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${color}15` }}>
          <Icon className="w-4.5 h-4.5" style={{ color }} />
        </div>
      </div>
      <div className="text-2xl font-bold text-[#1E293B] dark:text-[#e8ecf4]">{value}</div>
      {sub && <div className="text-xs text-[#94A3B8] dark:text-[#8b95a8] mt-1">{sub}</div>}
    </div>
  );
}

export default function SurveyAnalyticsPage() {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [surveyTypeId, setSurveyTypeId] = useState('');
  const { mode } = useColorMode();
  const isDark = mode === 'dark';

  const filters = useMemo(() => ({
    ...(surveyTypeId && { surveyTypeId }),
    ...(dateFrom && { dateFrom }),
    ...(dateTo && { dateTo }),
  }), [surveyTypeId, dateFrom, dateTo]);

  const { data, isLoading } = useSurveyAnalytics(filters);
  const { data: typesData } = useSurveyTypes({ limit: 100 });
  const { exportCsv } = useSurveyCsvExport();
  const { exportExcel } = useSurveyExcelExport();

  const analytics = data?.data;
  const kpis = analytics?.kpis;
  const trends = analytics?.trends ?? [];
  const ratingDist = analytics?.ratingDistribution ?? [];
  const questionBreakdown = analytics?.questionBreakdown ?? [];
  const surveyTypes = typesData?.data ?? [];

  const tooltipStyle = {
    borderRadius: 12,
    border: `1px solid ${isDark ? '#1e2433' : '#E2E8F0'}`,
    boxShadow: `0 4px 12px rgba(0,0,0,${isDark ? 0.3 : 0.08})`,
    fontSize: 13,
    backgroundColor: isDark ? '#111520' : '#ffffff',
    color: isDark ? '#e8ecf4' : '#1E293B',
  };

  const gridColor = isDark ? '#1e2433' : '#F1F5F9';
  const axisFill = isDark ? '#8b95a8' : '#94A3B8';

  return (
    <div className="p-4 sm:p-6 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#1E293B] dark:text-[#e8ecf4]">Survey Analytics</h1>
          <p className="text-sm text-[#64748B] dark:text-[#8b95a8] mt-1">Aggregated insights across all survey campaigns</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => exportCsv(filters)}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#475569] dark:text-[#8b95a8] bg-white dark:bg-[#111520] border border-[#CBD5E1] dark:border-[#1e2433] rounded-xl hover:bg-[#F8FAFC] dark:hover:bg-[#1e2433] transition-colors"
          >
            <FileDown className="w-4 h-4" /> CSV
          </button>
          <button
            onClick={() => exportExcel(filters)}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0D5C63] rounded-xl hover:bg-[#094B52] transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4" /> Excel
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E8F0] dark:border-[#1e2433] p-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-xs font-medium text-[#64748B] dark:text-[#8b95a8] mb-1">Survey Type</label>
          <select
            value={surveyTypeId}
            onChange={(e) => setSurveyTypeId(e.target.value)}
            className="rounded-xl border border-[#CBD5E1] dark:border-[#1e2433] px-3 py-2 text-sm text-[#1E293B] dark:text-[#e8ecf4] bg-white dark:bg-[#0b0e14] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#44A1A0]"
          >
            <option value="">All Types</option>
            {surveyTypes.map((t: { _id: string; title: string }) => (
              <option key={t._id} value={t._id}>{t.title}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#64748B] dark:text-[#8b95a8] mb-1">From</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-xl border border-[#CBD5E1] dark:border-[#1e2433] px-3 py-2 text-sm text-[#1E293B] dark:text-[#e8ecf4] bg-white dark:bg-[#0b0e14] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#44A1A0]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#64748B] dark:text-[#8b95a8] mb-1">To</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-xl border border-[#CBD5E1] dark:border-[#1e2433] px-3 py-2 text-sm text-[#1E293B] dark:text-[#e8ecf4] bg-white dark:bg-[#0b0e14] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#44A1A0]"
          />
        </div>
        {(dateFrom || dateTo || surveyTypeId) && (
          <button
            onClick={() => { setDateFrom(''); setDateTo(''); setSurveyTypeId(''); }}
            className="px-3 py-2 text-sm text-[#64748B] dark:text-[#8b95a8] hover:text-[#DC2626] transition-colors"
          >
            Clear
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E8F0] dark:border-[#1e2433] p-5 space-y-3">
                <div className="h-4 w-20 bg-[#F1F5F9] dark:bg-[#1e2433] rounded animate-pulse" />
                <div className="h-8 w-16 bg-[#F1F5F9] dark:bg-[#1e2433] rounded animate-pulse" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E8F0] dark:border-[#1e2433] p-6 h-80 animate-pulse" />
            <div className="bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E8F0] dark:border-[#1e2433] p-6 h-80 animate-pulse" />
          </div>
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <KpiCard icon={ClipboardList} label="Total Surveys" value={kpis?.totalSurveys ?? 0} color="#0D5C63" />
            <KpiCard icon={BarChart3} label="Published" value={kpis?.publishedSurveys ?? 0} color="#44A1A0" />
            <KpiCard icon={Activity} label="Responses" value={kpis?.totalResponses ?? 0} color="#78CDD7" />
            <KpiCard icon={TrendingUp} label="Response Rate" value={`${kpis?.responseRate ?? 0}%`} color="#10B981" />
            <KpiCard icon={Star} label="Avg Rating" value={kpis?.averageRating ?? 0} color="#F59E0B" sub={kpis?.totalQuestions ? `from ${kpis.totalQuestions} ratings` : undefined} />
            <KpiCard icon={Activity} label="Completion Rate" value={`${analytics?.completionRate ?? 0}%`} color="#8B5CF6" />
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Responses Over Time */}
            <div className="bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E8F0] dark:border-[#1e2433] p-5 sm:p-6">
              <h3 className="text-sm font-semibold text-[#1E293B] dark:text-[#e8ecf4] mb-4">Responses Over Time</h3>
              {trends.length > 0 ? (
                <ResponsiveContainer width="100%" height={280}>
                  <AreaChart data={trends}>
                    <defs>
                      <linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#44A1A0" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#44A1A0" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: axisFill }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: axisFill }} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Area type="monotone" dataKey="count" stroke="#44A1A0" strokeWidth={2} fill="url(#trendGradient)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-[280px] text-sm text-[#94A3B8] dark:text-[#8b95a8]">No response data yet</div>
              )}
            </div>

            {/* Rating Distribution */}
            <div className="bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E8F0] dark:border-[#1e2433] p-5 sm:p-6">
              <h3 className="text-sm font-semibold text-[#1E293B] dark:text-[#e8ecf4] mb-4">Rating Distribution</h3>
              {ratingDist.length > 0 ? (
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie
                      data={ratingDist}
                      dataKey="count"
                      nameKey="rating"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={2}
                    >
                      {ratingDist.map((_rating: { rating: number; count: number; percentage: number }, i: number) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value: unknown, name: unknown) => [`${value ?? ''}`, `${name ?? ''} Star`]}
                    />
                    <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle" fill={isDark ? '#e8ecf4' : '#1E293B'} className="text-2xl font-bold">
                      {ratingDist.length}
                    </text>
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-[280px] text-sm text-[#94A3B8] dark:text-[#8b95a8]">No ratings data yet</div>
              )}
            </div>
          </div>

          {/* Question Breakdown */}
          {questionBreakdown.length > 0 && (
            <div className="bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E8F0] dark:border-[#1e2433] p-5 sm:p-6">
              <h3 className="text-sm font-semibold text-[#1E293B] dark:text-[#e8ecf4] mb-5">Question Breakdown</h3>
              <div className="space-y-6">
                {questionBreakdown.map((q: { questionId: string; label: string; type: string; totalAnswers: number; skipCount: number; choiceDistribution: { label: string; count: number; percentage: number }[]; mostCommonAnswer: string; averageValue: number | null }) => (
                  <div key={q.questionId} className="border-b border-[#F1F5F9] dark:border-[#1e2433] pb-5 last:border-0 last:pb-0">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <span className="text-xs font-medium text-[#44A1A0] uppercase tracking-wider">{q.type}</span>
                        <p className="text-sm font-medium text-[#1E293B] dark:text-[#e8ecf4] mt-0.5">{q.label}</p>
                      </div>
                      <div className="text-right text-xs text-[#94A3B8] dark:text-[#8b95a8] whitespace-nowrap ml-4">
                        <div>{q.totalAnswers} answers</div>
                        {q.skipCount > 0 && <div>{q.skipCount} skipped</div>}
                      </div>
                    </div>

                    {q.choiceDistribution?.length > 0 && (
                      <div className="mt-3 space-y-1.5">
                        {q.choiceDistribution.map((d: { label: string; count: number; percentage: number }) => (
                          <div key={d.label} className="flex items-center gap-3">
                            <span className="text-xs text-[#475569] dark:text-[#8b95a8] w-1/3 truncate">{d.label}</span>
                            <div className="flex-1 h-5 bg-[#F1F5F9] dark:bg-[#1e2433] rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#44A1A0] to-[#78CDD7] transition-all duration-500"
                                style={{ width: `${d.percentage}%` }}
                              />
                            </div>
                            <span className="text-xs text-[#64748B] dark:text-[#8b95a8] w-14 text-right">
                              {d.count} ({d.percentage}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {q.mostCommonAnswer && q.mostCommonAnswer !== '-' && (
                      <div className="mt-2 text-xs text-[#64748B] dark:text-[#8b95a8]">
                        Most common: <span className="font-medium text-[#1E293B] dark:text-[#e8ecf4]">{q.mostCommonAnswer}</span>
                      </div>
                    )}

                    {q.averageValue !== null && q.averageValue !== undefined && (
                      <div className="mt-2 text-xs text-[#64748B] dark:text-[#8b95a8]">
                        Average: <span className="font-medium text-[#1E293B] dark:text-[#e8ecf4]">{q.averageValue}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
