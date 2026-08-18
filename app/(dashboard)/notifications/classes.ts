// Notifications page Tailwind classes
export const notificationsClasses = {
  // Page layout
  page: 'min-h-screen bg-gradient-to-br from-surface via-surface-raised/50 to-surface p-6',
  container: 'max-w-4xl mx-auto',

  // Header
  header: 'mb-8',
  headerTop: 'flex items-center justify-between mb-4',
  title: 'text-3xl font-bold text-ink tracking-tight',
  markAllBtn: 'flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-accent hover:bg-accent-muted transition-colors',

  // Filter tabs
  filters: 'flex items-center gap-2 p-1 bg-surface-overlay rounded-xl',
  filterTab: 'px-4 py-2 rounded-lg text-sm font-medium text-ink-muted hover:text-ink transition-colors',
  filterTabActive: 'bg-surface-raised text-ink shadow-sm',

  // Stats bar
  statsBar: 'flex items-center gap-6 mt-4 text-sm text-ink-muted',
  statItem: 'flex items-center gap-2',
  statDot: 'w-2 h-2 rounded-full',
  statDotUnread: 'bg-accent',
  statDotTotal: 'bg-ink-faint/30',

  // List
  list: 'space-y-3',
  
  // Notification item card
  card: 'group relative flex gap-4 p-4 rounded-2xl border border-surface-border bg-surface-raised/80 backdrop-blur-sm hover:bg-surface-overlay/50 hover:border-accent/20 transition-all duration-200 cursor-pointer',
  cardUnread: 'bg-accent/5 border-accent/20',
  cardHover: 'hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/5',
  
  // Icon
  iconWrapper: 'flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center',
  iconTask: 'bg-accent/10 text-accent',
  iconStatus: 'bg-warning/10 text-warning',
  iconSystem: 'bg-danger/10 text-danger',
  iconDefault: 'bg-surface-overlay text-ink-muted',
  
  // Content
  content: 'flex-1 min-w-0',
  contentHeader: 'flex items-start justify-between gap-4',
  cardTitle: 'text-base font-medium text-ink group-hover:text-accent transition-colors',
  cardTitleUnread: 'font-semibold',
  cardTime: 'flex-shrink-0 text-xs text-ink-faint',
  cardBody: 'text-sm text-ink-muted mt-1 line-clamp-2',
  cardMeta: 'flex items-center gap-3 mt-2',
  cardType: 'text-2xs px-2 py-0.5 rounded-full bg-surface-overlay text-ink-faint font-medium uppercase tracking-wider',
  cardLink: 'text-xs text-accent hover:underline',
  
  // Unread indicator
  unreadDot: 'absolute top-4 right-4 w-2.5 h-2.5 rounded-full bg-accent shadow-[0_0_8px_var(--accent)]',

  // Actions
  actions: 'opacity-0 group-hover:opacity-100 absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-1 transition-opacity',
  actionBtn: 'p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-overlay transition-colors',

  // Empty state
  empty: 'py-16 text-center',
  emptyIcon: 'w-16 h-16 mx-auto text-ink-faint/30 mb-4',
  emptyTitle: 'text-lg font-semibold text-ink mb-2',
  emptyText: 'text-sm text-ink-muted',

  // Loading
  loading: 'py-8 flex items-center justify-center',
  loadingSpinner: 'w-8 h-8 border-3 border-accent/20 border-t-accent rounded-full animate-spin',

  // Pagination
  pagination: 'flex items-center justify-between mt-8 pt-6 border-t border-surface-border',
  paginationInfo: 'text-sm text-ink-muted',
  paginationBtns: 'flex items-center gap-2',
  paginationBtn: 'px-4 py-2 rounded-xl text-sm font-medium text-ink-muted hover:text-ink hover:bg-surface-overlay transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
  paginationBtnActive: 'bg-accent text-white hover:bg-accent-hover hover:text-white',
} as const;

export type NotificationsClassKey = keyof typeof notificationsClasses;
