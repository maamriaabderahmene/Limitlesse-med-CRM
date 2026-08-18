'use client';

import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { notificationsClasses as cls } from '../classes';
import { NotificationItem } from '../types';
import { NotificationType } from '@/types';
import {
  ClipboardCheck,
  RefreshCw,
  UserPlus,
  Clock,
  MessageSquare,
  FileUp,
  AlertCircle,
  Bell,
  Trash2,
  Check,
  ExternalLink,
} from 'lucide-react';

interface NotificationCardProps {
  notification: NotificationItem;
  onMarkAsRead: (id: string) => void;
  onDelete: (id: string) => void;
}

export function NotificationCard({ notification, onMarkAsRead, onDelete }: NotificationCardProps) {
  const router = useRouter();

  // Get icon for notification type
  const getIcon = () => {
    switch (notification.type) {
      case NotificationType.TASK_ASSIGNED:
        return { Icon: ClipboardCheck, className: cls.iconTask };
      case NotificationType.STATUS_CHANGED:
        return { Icon: RefreshCw, className: cls.iconStatus };
      case NotificationType.CLIENT_ASSIGNED:
        return { Icon: UserPlus, className: cls.iconTask };
      case NotificationType.AUTO_ABSENT:
        return { Icon: Clock, className: cls.iconStatus };
      case NotificationType.COMMENT_ADDED:
        return { Icon: MessageSquare, className: cls.iconTask };
      case NotificationType.IMPORT_COMPLETE:
        return { Icon: FileUp, className: cls.iconTask };
      case NotificationType.SYSTEM_ALERT:
      case NotificationType.SESSION_EXPIRED:
        return { Icon: AlertCircle, className: cls.iconSystem };
      default:
        return { Icon: Bell, className: cls.iconDefault };
    }
  };

  // Format time ago
  const timeAgo = (date: string) => {
    const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
    if (seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(date).toLocaleDateString();
  };

  // Format type label
  const formatType = (type: NotificationType) => {
    return type.replace(/_/g, ' ').toLowerCase();
  };

  const handleClick = () => {
    if (!notification.read) {
      onMarkAsRead(notification._id);
    }
    if (notification.link) {
      router.push(notification.link);
    }
  };

  const { Icon, className: iconClassName } = getIcon();

  return (
    <div
      onClick={handleClick}
      className={cn(
        cls.card,
        cls.cardHover,
        !notification.read && cls.cardUnread
      )}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && handleClick()}
    >
      {/* Unread indicator */}
      {!notification.read && <div className={cls.unreadDot} />}

      {/* Icon */}
      <div className={cn(cls.iconWrapper, iconClassName)}>
        <Icon className="w-5 h-5" />
      </div>

      {/* Content */}
      <div className={cls.content}>
        <div className={cls.contentHeader}>
          <h3 className={cn(cls.cardTitle, !notification.read && cls.cardTitleUnread)}>
            {notification.title}
          </h3>
          <span className={cls.cardTime}>{timeAgo(notification.createdAt)}</span>
        </div>
        
        <p className={cls.cardBody}>{notification.body}</p>
        
        <div className={cls.cardMeta}>
          <span className={cls.cardType}>{formatType(notification.type)}</span>
          {notification.link && (
            <span className={cls.cardLink}>
              <ExternalLink className="w-3 h-3 inline mr-1" />
              View details
            </span>
          )}
        </div>
      </div>

      {/* Hover actions */}
      <div className={cls.actions}>
        {!notification.read && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onMarkAsRead(notification._id);
            }}
            className={cls.actionBtn}
            title="Mark as read"
          >
            <Check className="w-4 h-4" />
          </button>
        )}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(notification._id);
          }}
          className={cn(cls.actionBtn, 'hover:text-danger hover:bg-danger-muted')}
          title="Delete"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export default NotificationCard;
