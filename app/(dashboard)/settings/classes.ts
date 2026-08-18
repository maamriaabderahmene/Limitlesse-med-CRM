// Settings page Tailwind classes
export const settingsClasses = {
  // Page layout
  page: 'min-h-screen bg-gradient-to-br from-surface via-surface-raised/50 to-surface',
  container: 'max-w-4xl mx-auto p-6',

  // Header
  header: 'mb-8',
  title: 'text-3xl font-bold text-ink tracking-tight flex items-center gap-3',
  titleIcon: 'w-8 h-8 text-accent',
  subtitle: 'text-ink-muted mt-1',

  // Navigation tabs
  tabs: 'flex flex-wrap gap-2 mb-8 p-1 bg-surface-overlay rounded-xl',
  tab: 'flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-ink-muted hover:text-ink transition-colors',
  tabActive: 'bg-surface-raised text-ink shadow-sm',
  tabIcon: 'w-4 h-4',

  // Section card
  section: 'bg-surface-raised/80 backdrop-blur-sm border border-surface-border rounded-2xl overflow-hidden mb-6',
  sectionHeader: 'flex items-center justify-between p-6 border-b border-surface-border',
  sectionTitle: 'text-lg font-semibold text-ink',
  sectionDescription: 'text-sm text-ink-muted mt-0.5',
  sectionBody: 'p-6',

  // Form elements
  formGroup: 'mb-6 last:mb-0',
  label: 'block text-sm font-medium text-ink mb-2',
  labelHint: 'text-ink-faint font-normal ml-1',
  input: 'w-full px-4 py-3 bg-surface-sunken border border-surface-border rounded-xl text-ink placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-all',
  inputError: 'border-danger focus:ring-danger/20 focus:border-danger',
  select: 'w-full px-4 py-3 bg-surface-sunken border border-surface-border rounded-xl text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-all appearance-none cursor-pointer',
  errorText: 'text-sm text-danger mt-1.5',
  helpText: 'text-sm text-ink-muted mt-1.5',

  // Avatar
  avatarSection: 'flex items-center gap-6',
  avatar: 'w-24 h-24 rounded-2xl bg-gradient-accent text-white flex items-center justify-center text-3xl font-bold shadow-lg shadow-accent/20',
  avatarImage: 'w-24 h-24 rounded-2xl object-cover shadow-lg',
  avatarActions: 'flex flex-col gap-2',
  avatarUploadBtn: 'px-4 py-2 bg-accent text-white rounded-xl text-sm font-medium hover:bg-accent-hover transition-colors',
  avatarRemoveBtn: 'px-4 py-2 text-danger text-sm font-medium hover:bg-danger-muted rounded-xl transition-colors',

  // Toggle switch
  toggleGroup: 'flex items-center justify-between py-4 border-b border-surface-border last:border-0',
  toggleLabel: 'flex-1',
  toggleTitle: 'text-sm font-medium text-ink',
  toggleDescription: 'text-sm text-ink-muted mt-0.5',
  toggle: 'relative w-12 h-7 bg-surface-sunken border border-surface-border rounded-full cursor-pointer transition-colors',
  toggleActive: 'bg-accent border-accent',
  toggleKnob: 'absolute top-1 left-1 w-5 h-5 bg-white rounded-full shadow-md transition-transform',
  toggleKnobActive: 'translate-x-5',

  // Two column grid
  grid: 'grid grid-cols-1 md:grid-cols-2 gap-6',

  // Buttons
  primaryBtn: 'px-6 py-3 bg-accent text-white rounded-xl font-medium hover:bg-accent-hover transition-all shadow-lg shadow-accent/20 disabled:opacity-50 disabled:cursor-not-allowed',
  secondaryBtn: 'px-6 py-3 bg-surface-overlay text-ink rounded-xl font-medium hover:bg-surface-sunken transition-colors',
  dangerBtn: 'px-6 py-3 bg-danger text-white rounded-xl font-medium hover:bg-danger-hover transition-colors',
  btnGroup: 'flex items-center gap-3 mt-6 pt-6 border-t border-surface-border',

  // Session card
  sessionCard: 'flex items-center gap-4 p-4 bg-surface-sunken rounded-xl',
  sessionCardCurrent: 'ring-2 ring-accent/30',
  sessionIcon: 'w-10 h-10 rounded-lg bg-surface-overlay flex items-center justify-center text-ink-muted',
  sessionInfo: 'flex-1',
  sessionDevice: 'text-sm font-medium text-ink',
  sessionMeta: 'text-xs text-ink-muted mt-0.5',
  sessionBadge: 'px-2 py-1 bg-success/10 text-success text-xs font-medium rounded-full',
  sessionLogoutBtn: 'text-sm text-danger hover:underline',

  // Password strength
  passwordStrength: 'flex gap-1 mt-2',
  passwordStrengthBar: 'h-1.5 rounded-full flex-1 transition-colors',
  passwordStrengthWeak: 'bg-danger',
  passwordStrengthMedium: 'bg-warning',
  passwordStrengthStrong: 'bg-success',
  passwordStrengthEmpty: 'bg-surface-overlay',

  // Info card
  infoCard: 'flex items-start gap-3 p-4 bg-accent/5 border border-accent/20 rounded-xl',
  infoIcon: 'w-5 h-5 text-accent flex-shrink-0 mt-0.5',
  infoText: 'text-sm text-ink-muted',

  // Loading
  loading: 'flex items-center justify-center py-12',
  loadingSpinner: 'w-8 h-8 border-3 border-accent/20 border-t-accent rounded-full animate-spin',
} as const;

export type SettingsClassKey = keyof typeof settingsClasses;
