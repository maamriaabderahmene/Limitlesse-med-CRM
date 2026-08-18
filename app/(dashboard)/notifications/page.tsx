'use client';

import { useTranslation } from 'react-i18next';
import { CheckCheck, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { notificationsClasses as cls } from './classes';
import { useNotifications } from './hooks/useNotifications';
import { NotificationFiltersBar } from './components/NotificationFiltersBar';
import { NotificationCard } from './components/NotificationCard';
import { EmptyNotifications } from './components/EmptyNotifications';

export default function NotificationsPage() {
  const { t } = useTranslation();
  const {
    notifications,
    meta,
    unreadCount,
    filters,
    setFilters,
    page,
    setPage,
    isLoading,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    isMarkingAllAsRead,
  } = useNotifications();

  const filterActive = filters.read !== 'all' || filters.type !== 'all';
  const totalPages = meta?.totalPages || 1;
  const total = meta?.total || 0;

  return (
    <div className={cls.page}>
      <div className={cls.container}>
        {/* Header */}
        <header className={cls.header}>
          <div className={cls.headerTop}>
            <h1 className={cls.title}>{t('notifications.title')}</h1>
            
            {unreadCount > 0 && (
              <button
                onClick={() => markAllAsRead()}
                disabled={isMarkingAllAsRead}
                className={cls.markAllBtn}
              >
                <CheckCheck className="w-4 h-4" />
                {isMarkingAllAsRead ? t('common.loading') : t('notifications.markAllRead')}
              </button>
            )}
          </div>

          {/* Filters */}
          <NotificationFiltersBar
            filters={filters}
            onFilterChange={setFilters}
            unreadCount={unreadCount}
            totalCount={total}
          />
        </header>

        {/* Notifications list */}
        {isLoading ? (
          <div className={cls.loading}>
            <div className={cls.loadingSpinner} />
          </div>
        ) : notifications.length === 0 ? (
          <EmptyNotifications filterActive={filterActive} />
        ) : (
          <>
            <div className={cls.list}>
              {notifications.map((notification) => (
                <NotificationCard
                  key={notification._id}
                  notification={notification}
                  onMarkAsRead={markAsRead}
                  onDelete={deleteNotification}
                />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className={cls.pagination}>
                <span className={cls.paginationInfo}>
                  {t('notifications.pageOf', { page, totalPages, total })}
                </span>
                
                <div className={cls.paginationBtns}>
                  <button
                    onClick={() => setPage(page - 1)}
                    disabled={page <= 1}
                    className={cls.paginationBtn}
                  >
                    <ChevronLeft className="w-4 h-4" />
                    {t('common.back')}
                  </button>
                  
                  {/* Page numbers */}
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const pageNum = page <= 3 ? i + 1 : page - 2 + i;
                    if (pageNum > totalPages) return null;
                    return (
                      <button
                        key={pageNum}
                        onClick={() => setPage(pageNum)}
                        className={cn(
                          cls.paginationBtn,
                          pageNum === page && cls.paginationBtnActive
                        )}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                  
                  <button
                    onClick={() => setPage(page + 1)}
                    disabled={page >= totalPages}
                    className={cls.paginationBtn}
                  >
                    {t('common.next')}
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
