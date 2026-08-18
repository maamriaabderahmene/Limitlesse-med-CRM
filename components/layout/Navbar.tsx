'use client';

import { useSession, signOut } from 'next-auth/react';
import { usePresenceStore } from '@/store/usePresenceStore';
import { usePresenceToggle } from '@/hooks/usePresence';
import { useColorMode } from '@/app/src/theme';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import { changeLanguage } from '@/lib/i18n';
import type { AppLanguage } from '@/lib/i18n';
import {
  LogOut,
  Radio,
  CircleOff,
  User,
  Sun,
  Moon,
  Search,
  Command,
  ChevronDown,
  Languages,
} from 'lucide-react';
import { useState } from 'react';
import { CommandPalette, useCommandPalette } from '@/components/organisms/CommandPalette';
import { NotificationBell } from './Navbar/NotificationBell';

export default function Navbar() {
  const { data: session } = useSession();
  const { isPresent } = usePresenceStore();
  const presenceMutation = usePresenceToggle();
  const { mode, toggleColorMode } = useColorMode();
  const user = session?.user as Record<string, unknown> | undefined;
  const role = user?.role as string;
  const [showUserMenu, setShowUserMenu] = useState(false);
  const commandPalette = useCommandPalette();
  const { t, i18n } = useTranslation();

  const cycleLanguage = () => {
    const order: AppLanguage[] = ['en', 'fr', 'ar'];
    const current = i18n.language as AppLanguage;
    const idx = order.indexOf(current);
    const next = order[(idx + 1) % order.length];
    changeLanguage(next);
  };

  const langLabel = { en: 'EN', fr: 'FR', ar: 'AR' }[i18n.language] ?? 'FR';

  return (
    <header className="h-[var(--navbar-height)] bg-surface-raised/80 backdrop-blur-xl border-b border-surface-border flex items-center justify-between px-6 sticky top-0 z-30">
      {/* Left — Search trigger */}
      <div className="flex items-center gap-4">
        <button 
          onClick={commandPalette.open}
          className={cn(
            'flex items-center gap-3 px-4 py-2 rounded-xl',
            'bg-surface-sunken/50 border border-surface-border',
            'text-ink-faint hover:text-ink hover:border-accent/30',
            'transition-all duration-200 ease-out-expo',
            'group'
          )}
          title={`${t('nav.quickSearch')} (⌘K)`}
        >
          <Search className="w-4 h-4 group-hover:text-accent transition-colors" />
          <span className="text-sm hidden sm:inline">{t('nav.search')}</span>
          <kbd className="hidden sm:flex items-center gap-0.5 px-1.5 py-0.5 bg-surface-overlay rounded text-2xs font-mono text-ink-faint">
            <Command className="w-3 h-3" />K
          </kbd>
        </button>
      </div>

      {/* Right — user controls */}
      <div className="flex items-center gap-3">
        {/* Language toggle */}
        <button
          onClick={cycleLanguage}
          className={cn(
            'p-2.5 rounded-xl min-w-[2.75rem]',
            'text-ink-faint hover:text-accent hover:bg-accent-muted',
            'transition-all duration-200 ease-out-expo',
            'font-semibold text-xs tracking-wide'
          )}
          title={t('settings.language')}
        >
          <span className="flex items-center gap-1.5">
            <Languages className="w-4 h-4" />
            <span className="hidden sm:inline">{langLabel}</span>
          </span>
        </button>

        {/* Theme toggle */}
        <button
          onClick={toggleColorMode}
          className={cn(
            'p-2.5 rounded-xl',
            'text-ink-faint hover:text-accent hover:bg-accent-muted',
            'transition-all duration-200 ease-out-expo',
            'group'
          )}
          title={mode === 'dark' ? t('theme.switchToLight') : t('theme.switchToDark')}
        >
          {mode === 'dark' ? (
            <Sun className="w-5 h-5 group-hover:rotate-45 transition-transform duration-300" />
          ) : (
            <Moon className="w-5 h-5 group-hover:-rotate-12 transition-transform duration-300" />
          )}
        </button>

        {/* Notifications — Enhanced with real data */}
        <NotificationBell />

        {/* Divider */}
        <div className="w-px h-8 bg-surface-border" />

        {/* Presence toggle (workers only) */}
        {role !== 'ADMIN' && (
          <button
            onClick={() =>
              presenceMutation.mutate(isPresent ? 'CLOCK_OUT' : 'CLOCK_IN')
            }
            disabled={presenceMutation.isPending}
            className={cn(
              'flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold',
              'transition-all duration-300 ease-out-expo border',
              isPresent
                ? 'bg-success/10 border-success/30 text-success hover:bg-success/20 shadow-[0_0_12px_-2px_var(--success)]'
                : 'bg-surface-overlay border-surface-border text-ink-muted hover:border-accent/30 hover:text-accent'
            )}
          >
            {isPresent ? (
              <>
                <Radio className="w-3.5 h-3.5 animate-glow-pulse" />
                <span>{t('common.online')}</span>
              </>
            ) : (
              <>
                <CircleOff className="w-3.5 h-3.5" />
                <span>{t('common.offline')}</span>
              </>
            )}
          </button>
        )}

        {/* User info & dropdown */}
        <div className="relative">
          <button 
            onClick={() => setShowUserMenu(!showUserMenu)}
            className={cn(
              'flex items-center gap-3 px-3 py-2 rounded-xl',
              'hover:bg-surface-overlay transition-all duration-200',
              'group'
            )}
          >
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-ink leading-tight group-hover:text-accent transition-colors">
                {user?.name as string}
              </p>
                <p className="text-2xs text-ink-faint uppercase tracking-wider">{t(`role.${role}`, role)}</p>
            </div>
            
            {/* Avatar */}
            <div className={cn(
              'w-9 h-9 rounded-xl flex items-center justify-center',
              'bg-gradient-accent text-white',
              'ring-2 ring-transparent group-hover:ring-accent/30',
              'transition-all duration-200'
            )}>
              <User className="w-4 h-4" />
            </div>
            
            <ChevronDown className={cn(
              'w-4 h-4 text-ink-faint transition-transform duration-200',
              showUserMenu && 'rotate-180'
            )} />
          </button>

          {/* Dropdown menu */}
          {showUserMenu && (
            <>
              {/* Backdrop */}
              <div 
                className="fixed inset-0 z-40" 
                onClick={() => setShowUserMenu(false)} 
              />
              
              {/* Menu */}
              <div className={cn(
                'absolute right-0 top-full mt-2 w-56 z-50',
                'bg-surface-raised border border-surface-border rounded-xl',
                'shadow-xl animate-scale-in origin-top-right',
                'overflow-hidden'
              )}>
                <div className="p-3 border-b border-surface-border">
                  <p className="text-sm font-semibold text-ink">{user?.name as string}</p>
                  <p className="text-xs text-ink-faint">{user?.email as string}</p>
                </div>
                
                <div className="p-2">
                  <button
                    onClick={() => signOut({ callbackUrl: '/signin' })}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg',
                      'text-sm text-ink-muted hover:text-danger hover:bg-danger-muted',
                      'transition-colors duration-150'
                    )}
                  >
                    <LogOut className="w-4 h-4" />
                    {t('nav.signout')}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Command Palette */}
      <CommandPalette isOpen={commandPalette.isOpen} onClose={commandPalette.close} />
    </header>
  );
}
