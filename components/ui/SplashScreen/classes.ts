// SplashScreen Tailwind classes — Insane design with animations
export const splashClasses = {
  // Container
  overlay: 'fixed inset-0 z-[9999] flex items-center justify-center bg-surface transition-all duration-500',
  overlayHidden: 'opacity-0 scale-95 pointer-events-none',
  overlayVisible: 'opacity-100 scale-100',

  // Content wrapper
  content: 'flex flex-col items-center justify-center gap-8',

  // Logo container
  logoContainer: 'relative flex items-center justify-center',
  logoGlow: 'absolute inset-0 blur-3xl opacity-30 bg-gradient-to-r from-accent via-cyan-400 to-accent animate-pulse',
  logoWrapper: 'relative z-10 flex items-center gap-4',
  
  // Logo icon
  logoIcon: 'w-20 h-20 md:w-24 md:h-24 rounded-2xl bg-gradient-to-br from-accent to-cyan-600 flex items-center justify-center shadow-2xl shadow-accent/30',
  logoIconInner: 'text-white font-bold text-3xl md:text-4xl font-display tracking-tighter',

  // Brand text
  brandText: 'flex flex-col items-start',
  brandName: 'text-3xl md:text-4xl font-bold text-ink tracking-tight',
  brandTagline: 'text-ink-muted text-sm md:text-base font-medium tracking-wide',

  // Progress section
  progressSection: 'w-64 md:w-80 flex flex-col gap-3',
  progressBar: 'h-1.5 bg-surface-overlay rounded-full overflow-hidden',
  progressFill: 'h-full bg-gradient-to-r from-accent via-cyan-400 to-accent rounded-full transition-all duration-300 ease-out',
  
  // Loading text
  loadingText: 'text-ink-faint text-xs text-center animate-pulse',

  // Version
  version: 'absolute bottom-6 right-6 text-ink-faint/50 text-xs font-mono',

  // Decorative elements
  decorativeOrb1: 'absolute top-20 left-20 w-64 h-64 rounded-full bg-accent/5 blur-3xl animate-float',
  decorativeOrb2: 'absolute bottom-20 right-20 w-48 h-48 rounded-full bg-cyan-500/5 blur-3xl animate-float',
  decorativeGrid: 'absolute inset-0 opacity-[0.02] pointer-events-none',
} as const;

export type SplashClassKey = keyof typeof splashClasses;
