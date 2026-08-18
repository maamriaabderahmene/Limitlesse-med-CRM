'use client';

import { cn } from '@/lib/utils';
import { notificationsClasses as cls } from '../classes';
import { NotificationFilters } from '../types';
import { NotificationType } from '@/types';

interface NotificationFiltersBarProps {
  filters: NotificationFilters;
  onFilterChange: (filters: Partial<NotificationFilters>) => void;
  unreadCount: number;
  totalCount: number;
}

const readTabs = [
  { value: 'all' as const, label: 'All' },
  { value: 'unread' as const, label: 'Unread' },
  { value: 'read' as const, label: 'Read' },
];

const typeTabs = [
  { value: 'all' as const, label: 'All Types' },
  { value: NotificationType.TASK_ASSIGNED, label: 'Tasks' },
  { value: NotificationType.STATUS_CHANGED, label: 'Status' },
  { value: NotificationType.CLIENT_ASSIGNED, label: 'Clients' },
  { value: NotificationType.SYSTEM_ALERT, label: 'System' },
  { value: NotificationType.IMPORT_COMPLETE, label: 'Imports' },
];

export function NotificationFiltersBar({
  filters,
  onFilterChange,
  unreadCount,
  totalCount,
}: NotificationFiltersBarProps) {
  return (
    <div>
      {/* Read status tabs */}
      <div className={cls.filters}>
        {readTabs.map((tab) => (
          <button
            key={tab.value}
            onClick={() => onFilterChange({ read: tab.value })}
            className={cn(
              cls.filterTab,
              filters.read === tab.value && cls.filterTabActive
            )}
          >
            {tab.label}
            {tab.value === 'unread' && unreadCount > 0 && (
              <span className="ml-1.5 px-1.5 py-0.5 text-2xs bg-accent text-white rounded-full">
                {unreadCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Type filter & stats */}
      <div className="flex items-center justify-between mt-4">
        {/* Type dropdown/tabs */}
        <div className="flex items-center gap-2">
          <span className="text-sm text-ink-muted">Type:</span>
          <select
            value={filters.type}
            onChange={(e) => onFilterChange({ type: e.target.value as NotificationFilters['type'] })}
            className="px-3 py-1.5 rounded-lg bg-surface-overlay border border-surface-border text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent/20"
          >
            {typeTabs.map((tab) => (
              <option key={tab.value} value={tab.value}>
                {tab.label}
              </option>
            ))}
          </select>
        </div>

        {/* Stats */}
        <div className={cls.statsBar}>
          <div className={cls.statItem}>
            <span className={cn(cls.statDot, cls.statDotUnread)} />
            <span>{unreadCount} unread</span>
          </div>
          <div className={cls.statItem}>
            <span className={cn(cls.statDot, cls.statDotTotal)} />
            <span>{totalCount} total</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default NotificationFiltersBar;
