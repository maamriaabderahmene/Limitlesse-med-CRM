'use client';

import { useState } from 'react';
import { useAuditLog } from '@/hooks/useAudit';
import { AuditAction, TargetType } from '@/types';
import {
  Shield,
  Clock,
  User,
} from 'lucide-react';

export default function AuditPage() {
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('');
  const [targetFilter, setTargetFilter] = useState('');

  const { data, isLoading } = useAuditLog({
    page,
    limit: 50,
    ...(actionFilter && { action: actionFilter }),
    ...(targetFilter && { targetType: targetFilter }),
  });

  const logs = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="space-y-4 animate-fade-in">
      <div>
        <h1 className="text-xl font-bold text-ink flex items-center gap-2">
          <Shield className="w-5 h-5 text-accent" />
          Audit Log
        </h1>
        <p className="text-sm text-ink-muted mt-0.5">Immutable activity trail</p>
      </div>

      {/* Filters */}
      <div className="card p-3 flex items-center gap-3 flex-wrap">
        <select
          value={actionFilter}
          onChange={e => { setActionFilter(e.target.value); setPage(1); }}
          className="bg-surface-sunken border border-surface-border rounded-lg px-3 py-2 text-sm text-ink outline-none focus:border-accent"
        >
          <option value="">All Actions</option>
          {Object.values(AuditAction).map(a => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
        <select
          value={targetFilter}
          onChange={e => { setTargetFilter(e.target.value); setPage(1); }}
          className="bg-surface-sunken border border-surface-border rounded-lg px-3 py-2 text-sm text-ink outline-none focus:border-accent"
        >
          <option value="">All Targets</option>
          {Object.values(TargetType).map(t => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      {/* Log table */}
      <div className="card overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-surface-overlay text-xs uppercase tracking-wider text-ink-faint">
              <th className="text-left px-4 py-3 font-medium">Time</th>
              <th className="text-left px-4 py-3 font-medium">Actor</th>
              <th className="text-left px-4 py-3 font-medium">Action</th>
              <th className="text-left px-4 py-3 font-medium">Target</th>
              <th className="text-left px-4 py-3 font-medium">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {isLoading ? (
              Array.from({ length: 10 }).map((_, i) => (
                <tr key={i}>
                  {Array.from({ length: 5 }).map((_, j) => (
                    <td key={j} className="px-4 py-3"><div className="h-4 w-20 shimmer rounded" /></td>
                  ))}
                </tr>
              ))
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-center py-12 text-ink-faint text-sm">
                  No audit logs found
                </td>
              </tr>
            ) : (
              logs.map((log: Record<string, unknown>) => (
                <tr key={log._id as string} className="hover:bg-surface-overlay/50 transition-colors">
                  <td className="px-4 py-3 text-xs text-ink-muted whitespace-nowrap">
                    <Clock className="w-3 h-3 inline mr-1" />
                    {new Date(log.createdAt as string).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-sm text-ink">
                    <User className="w-3 h-3 inline mr-1 text-ink-faint" />
                    {(log.actorId as Record<string, string>)?.fullName ?? (log.actorId as string)}
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-xs font-medium bg-accent-muted text-accent rounded-full px-2 py-0.5">
                      {log.action as string}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-ink-muted">
                    <span className="text-xs bg-surface-overlay rounded px-1.5 py-0.5 mr-1">
                      {log.targetType as string}
                    </span>
                    <span className="font-mono text-xs text-ink-faint">{(log.targetId as string)?.slice(0, 12)}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-faint max-w-xs truncate">
                    {log.payload ? JSON.stringify(log.payload).slice(0, 80) : '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 py-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage(p => p - 1)}
            className="btn-ghost disabled:opacity-30 text-sm"
          >Previous</button>
          <span className="text-sm text-ink-muted">Page {page} of {meta.totalPages}</span>
          <button
            disabled={page >= meta.totalPages}
            onClick={() => setPage(p => p + 1)}
            className="btn-ghost disabled:opacity-30 text-sm"
          >Next</button>
        </div>
      )}
    </div>
  );
}
