import { NotificationType } from '@/types';

export interface NotificationFilters {
  read: 'all' | 'unread' | 'read';
  type: NotificationType | 'all';
}

export interface NotificationItem {
  _id: string;
  notificationId: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  read: boolean;
  link?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationsPageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
