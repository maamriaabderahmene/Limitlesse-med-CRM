export const businessPageClasses = {
  container: "space-y-4",

  // Header
  header: "flex items-center justify-between",
  headerLeft: "",
  pageTitle: "text-xl font-bold text-ink flex items-center gap-2",
  pageTitleIcon: "w-5 h-5 text-accent",
  recordCount: "text-sm text-ink-muted mt-0.5",

  // Admin controls
  adminControls: "flex items-center gap-2",
  assignBtn: "btn-accent flex items-center gap-2 text-sm",
  importBtn: "btn-ghost flex items-center gap-2 text-sm",
  exportBtn: "btn-ghost flex items-center gap-2 text-sm",
  btnIcon: "w-4 h-4",

  // Toolbar
  toolbar: "card p-3 flex items-center gap-3",
  searchWrapper: "relative flex-1 max-w-md",
  searchIcon: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint",
  searchInput:
    "w-full bg-surface-sunken border border-surface-border rounded-lg pl-10 pr-4 py-2 text-sm text-ink placeholder:text-ink-faint outline-none transition-colors focus:border-accent",
  selectInput:
    "bg-surface-sunken border border-surface-border rounded-lg px-3 py-2 text-sm text-ink outline-none focus:border-accent",
  wilayaInput:
    "w-20 bg-surface-sunken border border-surface-border rounded-lg px-3 py-2 text-sm text-ink placeholder:text-ink-faint outline-none focus:border-accent",
  viewToggleWrapper:
    "flex items-center border-l border-surface-border pl-3 gap-1",
  viewToggleBtn: "p-2 rounded-md transition-colors",
  viewToggleBtnActive: "bg-accent/10 text-accent",
  viewToggleBtnInactive: "text-ink-faint hover:text-ink",
  viewToggleIcon: "w-4 h-4",

  // Grid wrapper
  gridWrapper: "card",
  gridContainer: "style={{ height: 'calc(100vh - 250px)' }}",

  // Card grid
  cardGrid: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4",

  // Business card
  card: "card p-4 hover:border-accent/30 transition-colors cursor-pointer group",
  cardHeader: "flex items-start justify-between mb-2",
  cardTitle:
    "font-medium text-ink truncate group-hover:text-accent transition-colors",
  cardPhone: "text-sm text-ink-muted font-mono",
  cardFooter: "flex items-center justify-between mt-3 text-xs text-ink-faint",
  cardScore: "text-accent font-medium",

  // Skeleton
  skeleton: "card p-4 space-y-3",
  skeletonLine1: "h-4 w-3/4 shimmer rounded",
  skeletonLine2: "h-3 w-1/2 shimmer rounded",
  skeletonLine3: "h-3 w-1/3 shimmer rounded",

  // Status badges
  badgeUntreated: "badge-untreated",
  badgeProgress: "badge-progress",
  badgeTreated: "badge-treated",
  badgeArchived: "badge-archived",
} as const;

export const STATUS_BADGE_CLASSES: Record<string, string> = {
  UNTREATED: businessPageClasses.badgeUntreated,
  IN_PROGRESS: businessPageClasses.badgeProgress,
  TREATED: businessPageClasses.badgeTreated,
  ARCHIVED: businessPageClasses.badgeArchived,
};
