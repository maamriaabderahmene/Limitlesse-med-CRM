export const commercialsPageClasses = {
  container: "space-y-4",

  // Header
  header: "flex items-center justify-between",
  pageTitle: "text-xl font-bold text-ink flex items-center gap-2",
  pageTitleIcon: "w-5 h-5 text-accent",
  commercialCount: "text-sm text-ink-muted mt-0.5",
  addBtn: "btn-accent flex items-center gap-2 text-sm",
  btnIcon: "w-4 h-4",

  // Search
  searchWrapper: "relative max-w-md",
  searchIcon: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint",
  searchInput:
    "w-full bg-surface-sunken border border-surface-border rounded-lg pl-10 pr-4 py-2 text-sm text-ink placeholder:text-ink-faint outline-none focus:border-accent",

  // Grid
  gridWrapper: "card",

  // Status badges
  statusOnline:
    "flex items-center gap-1 text-xs rounded-full px-2 py-0.5 bg-success-muted text-success",
  statusOffline:
    "flex items-center gap-1 text-xs rounded-full px-2 py-0.5 bg-surface-overlay text-ink-faint",
  statusIcon: "w-3 h-3",

  // Active badges
  activeYes: "text-xs px-2 py-0.5 rounded-full bg-success-muted text-success",
  activeNo: "text-xs px-2 py-0.5 rounded-full bg-danger-muted text-danger",

  // Modal
  modalOverlay:
    "fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in",
  modalCard: "card p-6 w-full max-w-md animate-scale-in",
  modalHeader: "flex items-center justify-between mb-6",
  modalTitle: "text-lg font-semibold text-ink",
  modalCloseBtn: "p-1 rounded text-ink-faint hover:text-ink",
  modalCloseIcon: "w-5 h-5",
  modalForm: "space-y-4",
  modalActions: "flex gap-3 pt-2",
  cancelBtn: "btn-ghost flex-1",
  submitBtn: "btn-accent flex-1 disabled:opacity-50",
  errorText: "text-sm text-danger",

  // Form field
  fieldWrapper: "",
  fieldLabel: "block text-sm font-medium text-ink-muted mb-1",
  fieldInput:
    "w-full bg-surface-sunken border border-surface-border rounded-lg px-4 py-2 text-sm text-ink outline-none focus:border-accent",
} as const;
