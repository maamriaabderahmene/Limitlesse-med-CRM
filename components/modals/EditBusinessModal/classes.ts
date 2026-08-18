// EditBusinessModal Tailwind classes
export const editBusinessClasses = {
  // Overlay
  overlay: 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm',
  overlayHidden: 'opacity-0 pointer-events-none',
  overlayVisible: 'opacity-100',

  // Panel
  panel: 'relative w-full max-w-2xl max-h-[90vh] rounded-2xl bg-surface-raised border border-surface-border shadow-2xl shadow-black/40 overflow-hidden flex flex-col',
  panelHidden: 'scale-95 opacity-0',
  panelVisible: 'scale-100 opacity-100',
  panelTransition: 'transition-all duration-200 ease-out',

  // Header
  header: 'flex items-center justify-between p-6 border-b border-surface-border bg-gradient-to-r from-accent/10 to-transparent',
  headerTitle: 'text-xl font-bold text-ink',
  headerSubtitle: 'text-sm text-ink-muted mt-0.5',
  closeBtn: 'p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-overlay transition-colors',

  // Body
  body: 'flex-1 overflow-y-auto p-6',
  grid: 'grid grid-cols-1 md:grid-cols-2 gap-6',
  fullWidth: 'md:col-span-2',

  // Form elements
  formGroup: 'space-y-2',
  label: 'block text-sm font-medium text-ink',
  labelRequired: 'text-danger',
  input: 'w-full px-4 py-3 bg-surface-sunken border border-surface-border rounded-xl text-ink placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-all',
  inputError: 'border-danger focus:ring-danger/20 focus:border-danger',
  select: 'w-full px-4 py-3 bg-surface-sunken border border-surface-border rounded-xl text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-all appearance-none cursor-pointer',
  textarea: 'w-full px-4 py-3 bg-surface-sunken border border-surface-border rounded-xl text-ink placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-all resize-none',
  errorText: 'text-sm text-danger',
  helpText: 'text-sm text-ink-muted',

  // Status selector
  statusGrid: 'grid grid-cols-2 md:grid-cols-4 gap-2',
  statusBtn: 'px-3 py-2 rounded-lg text-sm font-medium border transition-all',
  statusBtnActive: 'border-accent bg-accent/10 text-accent',
  statusBtnInactive: 'border-surface-border bg-surface-sunken text-ink-muted hover:border-accent/30',

  // Footer
  footer: 'flex items-center justify-between p-4 bg-surface-sunken border-t border-surface-border',
  footerLeft: 'text-sm text-ink-muted',
  footerRight: 'flex items-center gap-3',
  cancelBtn: 'px-5 py-2.5 rounded-xl text-sm font-medium text-ink-muted hover:text-ink hover:bg-surface-overlay transition-colors',
  saveBtn: 'px-5 py-2.5 rounded-xl text-sm font-semibold bg-accent text-white hover:bg-accent-hover transition-all shadow-lg shadow-accent/20 disabled:opacity-50',

  // Loading
  spinner: 'w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin',
} as const;

export type EditBusinessClassKey = keyof typeof editBusinessClasses;
