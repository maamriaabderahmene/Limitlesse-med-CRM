// Navbar component Tailwind classes
export const navbarClasses = {
  // Header container
  header: 'h-[var(--navbar-height)] bg-surface-raised/80 backdrop-blur-xl border-b border-surface-border flex items-center justify-between px-6 sticky top-0 z-30',

  // Search button
  searchButton: 'flex items-center gap-3 px-4 py-2 rounded-xl bg-surface-sunken/50 border border-surface-border text-ink-faint hover:text-ink hover:border-accent/30 transition-all duration-200 ease-out-expo group',
  searchIcon: 'w-4 h-4 group-hover:text-accent transition-colors',
  searchText: 'text-sm hidden sm:inline',
  searchKbd: 'hidden sm:flex items-center gap-0.5 px-1.5 py-0.5 bg-surface-overlay rounded text-2xs font-mono text-ink-faint',

  // Icon button base
  iconButton: 'p-2.5 rounded-xl text-ink-faint hover:text-accent hover:bg-accent-muted transition-all duration-200 ease-out-expo group',

  // Theme toggle icons
  themeIconSun: 'w-5 h-5 group-hover:rotate-45 transition-transform duration-300',
  themeIconMoon: 'w-5 h-5 group-hover:-rotate-12 transition-transform duration-300',

  // Divider
  divider: 'w-px h-8 bg-surface-border',

  // Presence button
  presenceBase: 'flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all duration-300 ease-out-expo border',
  presenceOnline: 'bg-success/10 border-success/30 text-success hover:bg-success/20 shadow-[0_0_12px_-2px_var(--success)]',
  presenceOffline: 'bg-surface-overlay border-surface-border text-ink-muted hover:border-accent/30 hover:text-accent',
  presenceIcon: 'w-3.5 h-3.5',
  presenceIconOnline: 'w-3.5 h-3.5 animate-glow-pulse',

  // User menu button
  userMenuButton: 'flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-surface-overlay transition-all duration-200 group',
  userMenuName: 'text-sm font-semibold text-ink leading-tight group-hover:text-accent transition-colors',
  userMenuRole: 'text-2xs text-ink-faint uppercase tracking-wider',
  userMenuAvatar: 'w-9 h-9 rounded-xl flex items-center justify-center bg-gradient-accent text-white ring-2 ring-transparent group-hover:ring-accent/30 transition-all duration-200',
  userMenuChevron: 'w-4 h-4 text-ink-faint transition-transform duration-200',
  userMenuChevronOpen: 'rotate-180',

  // User dropdown
  dropdownBackdrop: 'fixed inset-0 z-40',
  dropdownMenu: 'absolute right-0 top-full mt-2 w-56 z-50 bg-surface-raised border border-surface-border rounded-xl shadow-xl animate-scale-in origin-top-right overflow-hidden',
  dropdownHeader: 'p-3 border-b border-surface-border',
  dropdownName: 'text-sm font-semibold text-ink',
  dropdownEmail: 'text-xs text-ink-faint',
  dropdownBody: 'p-2',
  dropdownItem: 'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-ink-muted hover:text-danger hover:bg-danger-muted transition-colors duration-150',
} as const;

export const notificationBellClasses = {
  // Bell button
  button: 'relative p-2.5 rounded-xl text-ink-faint hover:text-accent hover:bg-accent-muted transition-all duration-200 ease-out-expo group',
  buttonActive: 'text-accent bg-accent-muted',
  icon: 'w-5 h-5 group-hover:animate-bell-ring',

  // Badge
  badge: 'absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full text-2xs font-bold px-1',
  badgeUnread: 'bg-danger text-white animate-glow-pulse shadow-[0_0_8px_var(--danger)]',
  badgeDot: 'absolute top-1.5 right-1.5 w-2 h-2 bg-danger rounded-full animate-glow-pulse',

  // Dropdown
  dropdown: 'absolute right-0 top-full mt-2 w-80 z-50 bg-surface-raised border border-surface-border rounded-xl shadow-2xl shadow-black/20 animate-scale-in origin-top-right overflow-hidden',
  dropdownHeader: 'flex items-center justify-between px-4 py-3 border-b border-surface-border',
  dropdownTitle: 'text-sm font-semibold text-ink',
  dropdownMarkAll: 'text-xs text-accent hover:text-accent-hover cursor-pointer transition-colors',
  dropdownList: 'max-h-[320px] overflow-y-auto scrollbar-thin',
  dropdownFooter: 'p-3 border-t border-surface-border',
  dropdownViewAll: 'w-full py-2 text-sm text-center text-accent hover:text-accent-hover font-medium transition-colors',

  // Notification item
  item: 'flex gap-3 px-4 py-3 hover:bg-surface-overlay/50 transition-colors cursor-pointer border-b border-surface-border/50 last:border-0',
  itemUnread: 'bg-accent/5',
  itemIcon: 'flex-shrink-0 w-9 h-9 rounded-lg flex items-center justify-center',
  itemIconTask: 'bg-accent/10 text-accent',
  itemIconStatus: 'bg-warning/10 text-warning',
  itemIconSystem: 'bg-danger/10 text-danger',
  itemIconDefault: 'bg-surface-overlay text-ink-muted',
  itemContent: 'flex-1 min-w-0',
  itemTitle: 'text-sm font-medium text-ink truncate',
  itemTitleUnread: 'font-semibold',
  itemBody: 'text-xs text-ink-muted line-clamp-2 mt-0.5',
  itemTime: 'text-2xs text-ink-faint mt-1',
  itemDot: 'flex-shrink-0 w-2 h-2 rounded-full bg-accent mt-2',

  // Empty state
  empty: 'py-8 text-center',
  emptyIcon: 'w-12 h-12 mx-auto text-ink-faint/50 mb-3',
  emptyText: 'text-sm text-ink-muted',

  // Loading state
  loading: 'py-6 flex items-center justify-center',
  loadingSpinner: 'w-6 h-6 border-2 border-accent/20 border-t-accent rounded-full animate-spin',
} as const;

export type NavbarClassKey = keyof typeof navbarClasses;
export type NotificationBellClassKey = keyof typeof notificationBellClasses;
