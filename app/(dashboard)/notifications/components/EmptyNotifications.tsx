'use client';

import { BellOff } from 'lucide-react';
import { notificationsClasses as cls } from '../classes';

interface EmptyNotificationsProps {
  filterActive?: boolean;
}

export function EmptyNotifications({ filterActive }: EmptyNotificationsProps) {
  return (
    <div className={cls.empty}>
      <BellOff className={cls.emptyIcon} />
      <h3 className={cls.emptyTitle}>
        {filterActive ? 'No matching notifications' : 'No notifications yet'}
      </h3>
      <p className={cls.emptyText}>
        {filterActive
          ? 'Try adjusting your filters to see more notifications.'
          : 'When you receive notifications, they will appear here.'}
      </p>
    </div>
  );
}

export default EmptyNotifications;
