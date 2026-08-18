'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Bell, 
  ClipboardCheck, 
  AlertCircle, 
  RefreshCw, 
  UserPlus, 
  MessageSquare,
  FileUp,
  Clock,
  BellOff,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { notificationBellClasses as cls } from './classes';
import { NotificationType, INotification } from '@/types';

interface NotificationBellProps {
  className?: string;
}

export function NotificationBell({ className }: NotificationBellProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<INotification[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Fetch unread count
  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications/unread-count');
      if (res.ok) {
        const data = await res.json();
        setUnreadCount(data.data?.count || 0);
      }
    } catch (err) {
      console.error('Failed to fetch unread count:', err);
    }
  }, []);

  // Fetch latest notifications
  const fetchNotifications = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/notifications?limit=5');
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Poll for unread count every 30 seconds
  useEffect(() => {
    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 30000);
    return () => clearInterval(interval);
  }, [fetchUnreadCount]);

  // Fetch notifications when dropdown opens
  useEffect(() => {
    if (isOpen) {
      fetchNotifications();
    }
  }, [isOpen, fetchNotifications]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // Mark all as read
  const handleMarkAllRead = async () => {
    try {
      const res = await fetch('/api/notifications/mark-all-read', { method: 'PATCH' });
      if (res.ok) {
        setUnreadCount(0);
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      }
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  // Handle notification click
  const handleNotificationClick = async (notification: INotification) => {
    // Mark as read
    if (!notification.read) {
      try {
        await fetch(`/api/notifications/${notification._id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ read: true }),
        });
        setUnreadCount((prev) => Math.max(0, prev - 1));
        setNotifications((prev) =>
          prev.map((n) => (n._id === notification._id ? { ...n, read: true } : n))
        );
      } catch (err) {
        console.error('Failed to mark notification as read:', err);
      }
    }

    // Navigate if link exists
    if (notification.link) {
      setIsOpen(false);
      router.push(notification.link);
    }
  };

  // View all notifications
  const handleViewAll = () => {
    setIsOpen(false);
    router.push('/notifications');
  };

  // Get icon for notification type
  const getNotificationIcon = (type: NotificationType) => {
    switch (type) {
      case NotificationType.TASK_ASSIGNED:
        return { Icon: ClipboardCheck, className: cls.itemIconTask };
      case NotificationType.STATUS_CHANGED:
        return { Icon: RefreshCw, className: cls.itemIconStatus };
      case NotificationType.CLIENT_ASSIGNED:
        return { Icon: UserPlus, className: cls.itemIconTask };
      case NotificationType.AUTO_ABSENT:
        return { Icon: Clock, className: cls.itemIconStatus };
      case NotificationType.COMMENT_ADDED:
        return { Icon: MessageSquare, className: cls.itemIconTask };
      case NotificationType.IMPORT_COMPLETE:
        return { Icon: FileUp, className: cls.itemIconTask };
      case NotificationType.SYSTEM_ALERT:
      case NotificationType.SESSION_EXPIRED:
        return { Icon: AlertCircle, className: cls.itemIconSystem };
      default:
        return { Icon: Bell, className: cls.itemIconDefault };
    }
  };

  // Format time ago
  const timeAgo = (date: Date | string) => {
    const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
    if (seconds < 60) return t('time.justNow');
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return t('time.minutesAgo', { count: minutes });
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return t('time.hoursAgo', { count: hours });
    const days = Math.floor(hours / 24);
    if (days < 7) return t('time.daysAgo', { count: days });
    return new Date(date).toLocaleDateString();
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(cls.button, isOpen && cls.buttonActive, className)}
        title={t('notifications.title')}
        aria-label={`${t('notifications.title')}${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        aria-expanded={isOpen}
      >
        <Bell className={cls.icon} />
        
        {/* Badge */}
        {unreadCount > 0 && (
          <span className={cls.badge + ' ' + cls.badgeUnread}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className={cls.dropdown}>
          {/* Header */}
          <div className={cls.dropdownHeader}>
            <h3 className={cls.dropdownTitle}>{t('notifications.title')}</h3>
            {unreadCount > 0 && (
              <button onClick={handleMarkAllRead} className={cls.dropdownMarkAll}>
{t('notifications.markAllRead')}
              </button>
            )}
          </div>

          {/* Notifications list */}
          <div className={cls.dropdownList}>
            {isLoading ? (
              <div className={cls.loading}>
                <div className={cls.loadingSpinner} />
              </div>
            ) : notifications.length === 0 ? (
              <div className={cls.empty}>
                <BellOff className={cls.emptyIcon} />
                <p className={cls.emptyText}>{t('notifications.noNotifications')}</p>
              </div>
            ) : (
              notifications.map((notification) => {
                const { Icon, className: iconClassName } = getNotificationIcon(notification.type);
                return (
                  <div
                    key={notification._id}
                    onClick={() => handleNotificationClick(notification)}
                    className={cn(cls.item, !notification.read && cls.itemUnread)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && handleNotificationClick(notification)}
                  >
                    {/* Icon */}
                    <div className={cn(cls.itemIcon, iconClassName)}>
                      <Icon className="w-4 h-4" />
                    </div>

                    {/* Content */}
                    <div className={cls.itemContent}>
                      <p className={cn(cls.itemTitle, !notification.read && cls.itemTitleUnread)}>
                        {notification.title}
                      </p>
                      <p className={cls.itemBody}>{notification.body}</p>
                      <p className={cls.itemTime}>{timeAgo(notification.createdAt)}</p>
                    </div>

                    {/* Unread dot */}
                    {!notification.read && <div className={cls.itemDot} />}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className={cls.dropdownFooter}>
            <button onClick={handleViewAll} className={cls.dropdownViewAll}>
{t('notifications.viewAll')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationBell;
