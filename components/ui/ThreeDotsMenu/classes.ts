// ThreeDotsMenu Tailwind classes
export const threeDotsClasses = {
  // Trigger button
  trigger: 'p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-overlay transition-colors',
  triggerActive: 'text-ink bg-surface-overlay',
  triggerIcon: 'w-4 h-4',

  // Dropdown container
  dropdown: 'absolute z-50 w-48 py-1 bg-surface-raised border border-surface-border rounded-xl shadow-xl shadow-black/20 animate-scale-in origin-top-right overflow-hidden',
  dropdownLeft: 'right-full mr-2 origin-top-left',
  dropdownRight: 'left-full ml-2 origin-top-right',
  dropdownBelow: 'top-full mt-1',
  dropdownAbove: 'bottom-full mb-1',

  // Menu item
  item: 'w-full flex items-center gap-3 px-3 py-2.5 text-sm text-ink-muted hover:text-ink hover:bg-surface-overlay transition-colors cursor-pointer',
  itemIcon: 'w-4 h-4',
  itemLabel: 'flex-1 text-left',
  itemShortcut: 'text-2xs text-ink-faint',

  // Item variants
  itemDanger: 'text-danger hover:text-danger hover:bg-danger-muted',
  itemSuccess: 'text-success hover:text-success hover:bg-success/10',
  itemWarning: 'text-warning hover:text-warning hover:bg-warning/10',
  itemAccent: 'text-accent hover:text-accent hover:bg-accent-muted',

  // Divider
  divider: 'my-1 border-t border-surface-border',

  // Section header
  sectionHeader: 'px-3 py-1.5 text-2xs font-semibold text-ink-faint uppercase tracking-wider',

  // Backdrop
  backdrop: 'fixed inset-0 z-40',
} as const;

export type ThreeDotsClassKey = keyof typeof threeDotsClasses;
