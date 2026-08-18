// ConfirmDeleteModal Tailwind classes — Two-step delete confirmation
export const confirmDeleteClasses = {
  // Overlay
  overlay: 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm',
  overlayHidden: 'opacity-0 pointer-events-none',
  overlayVisible: 'opacity-100',
  
  // Panel
  panel: 'relative w-full max-w-md rounded-2xl bg-surface-raised border border-surface-border shadow-2xl shadow-black/40 overflow-hidden',
  panelHidden: 'scale-95 opacity-0',
  panelVisible: 'scale-100 opacity-100',
  panelTransition: 'transition-all duration-200 ease-out',

  // Header
  header: 'p-6 pb-4',
  headerIcon: 'w-14 h-14 mx-auto mb-4 rounded-full bg-danger/10 flex items-center justify-center',
  headerIconSvg: 'w-7 h-7 text-danger',
  title: 'text-xl font-bold text-ink text-center',

  // Body
  body: 'px-6 pb-6',
  description: 'text-sm text-ink-muted text-center mb-4',
  itemName: 'text-sm font-semibold text-ink bg-surface-overlay px-3 py-2 rounded-lg text-center border border-surface-border',

  // Warning callout
  warning: 'flex items-start gap-3 p-4 mt-4 rounded-xl bg-danger/5 border border-danger/20',
  warningIcon: 'w-5 h-5 text-danger flex-shrink-0 mt-0.5',
  warningText: 'text-sm text-danger/90',

  // Footer
  footer: 'flex items-center justify-end gap-3 p-4 bg-surface-sunken border-t border-surface-border',

  // Buttons
  cancelBtn: 'px-5 py-2.5 rounded-xl text-sm font-medium text-ink-muted hover:text-ink hover:bg-surface-overlay transition-colors',
  
  // Initial delete button
  deleteBtn: 'px-5 py-2.5 rounded-xl text-sm font-semibold bg-danger text-white hover:bg-danger-hover transition-all shadow-lg shadow-danger/20',
  deleteBtnLoading: 'opacity-70 cursor-not-allowed',
  
  // Confirm button (second step)
  confirmBtn: 'px-5 py-2.5 rounded-xl text-sm font-semibold bg-danger text-white animate-pulse border-2 border-danger shadow-lg shadow-danger/40',
  confirmBtnText: 'flex items-center gap-2',

  // Loading spinner
  spinner: 'w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin',
} as const;

export type ConfirmDeleteClassKey = keyof typeof confirmDeleteClasses;
