'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { createPortal } from 'react-dom';
import {
  Search,
  Building2,
  LayoutDashboard,
  BarChart3,
  Users,
  Settings,
  LogOut,
  Moon,
  Sun,
  Plus,
  FileText,
  Phone,
  Calendar,
  ArrowRight,
  Command,
  Hash,
  Zap,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { signOut } from 'next-auth/react';

interface CommandItem {
  id: string;
  label: string;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
  category: 'navigation' | 'actions' | 'settings';
  keywords?: string[];
  shortcut?: string;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CommandPalette({ isOpen, onClose }: CommandPaletteProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [mounted, setMounted] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Define all commands
  const commands: CommandItem[] = useMemo(() => [
    // Navigation
    {
      id: 'nav-dashboard',
      label: t('nav.dashboard'),
      description: 'View performance analytics',
      icon: LayoutDashboard,
      action: () => { router.push('/performance'); onClose(); },
      category: 'navigation',
      keywords: ['home', 'analytics', 'stats'],
      shortcut: '⌘D',
    },
    {
      id: 'nav-businesses',
      label: t('business.title'),
      description: 'Browse all businesses',
      icon: Building2,
      action: () => { router.push('/businesses'); onClose(); },
      category: 'navigation',
      keywords: ['leads', 'companies', 'clients'],
      shortcut: '⌘B',
    },
    {
      id: 'nav-calls',
      label: 'Go to Calls',
      description: 'View call history',
      icon: Phone,
      action: () => { router.push('/calls'); onClose(); },
      category: 'navigation',
      keywords: ['phone', 'history', 'log'],
    },
    {
      id: 'nav-users',
      label: 'Go to Users',
      description: 'Manage team members',
      icon: Users,
      action: () => { router.push('/users'); onClose(); },
      category: 'navigation',
      keywords: ['team', 'members', 'admin'],
    },
    {
      id: 'nav-reports',
      label: 'Go to Reports',
      description: 'View detailed reports',
      icon: BarChart3,
      action: () => { router.push('/reports'); onClose(); },
      category: 'navigation',
      keywords: ['analytics', 'charts', 'data'],
    },
    // Actions
    {
      id: 'action-new-business',
      label: t('business.addBusiness'),
      description: 'Add a new lead to the system',
      icon: Plus,
      action: () => { router.push('/businesses?action=create'); onClose(); },
      category: 'actions',
      keywords: ['add', 'new', 'lead', 'create'],
      shortcut: '⌘N',
    },
    {
      id: 'action-log-call',
      label: t('business.call'),
      description: 'Record a new call entry',
      icon: Phone,
      action: () => { router.push('/calls?action=log'); onClose(); },
      category: 'actions',
      keywords: ['phone', 'record', 'new'],
    },
    {
      id: 'action-export',
      label: 'Export Data',
      description: 'Download business data as CSV',
      icon: FileText,
      action: () => { router.push('/businesses?action=export'); onClose(); },
      category: 'actions',
      keywords: ['download', 'csv', 'excel'],
    },
    {
      id: 'action-schedule',
      label: 'Schedule Follow-up',
      description: 'Set a reminder for later',
      icon: Calendar,
      action: () => { router.push('/businesses?action=schedule'); onClose(); },
      category: 'actions',
      keywords: ['reminder', 'task', 'todo'],
    },
    // Settings
    {
      id: 'settings-profile',
      label: 'Profile Settings',
      description: 'Update your account details',
      icon: Settings,
      action: () => { router.push('/settings/profile'); onClose(); },
      category: 'settings',
      keywords: ['account', 'preferences'],
    },
    {
      id: 'settings-theme-dark',
      label: t('settings.switchToDark'),
      description: 'Enable dark theme',
      icon: Moon,
      action: () => { 
        document.documentElement.classList.add('dark');
        localStorage.setItem('theme', 'dark');
        onClose();
      },
      category: 'settings',
      keywords: ['theme', 'night', 'appearance'],
    },
    {
      id: 'settings-theme-light',
      label: t('settings.switchToLight'),
      description: 'Enable light theme',
      icon: Sun,
      action: () => {
        document.documentElement.classList.remove('dark');
        localStorage.setItem('theme', 'light');
        onClose();
      },
      category: 'settings',
      keywords: ['theme', 'day', 'appearance'],
    },
    {
      id: 'settings-logout',
      label: t('auth.signOut'),
      description: 'Log out of your account',
      icon: LogOut,
      action: () => { signOut({ callbackUrl: '/signin' }); onClose(); },
      category: 'settings',
      keywords: ['logout', 'exit', 'leave'],
    },
  ], [router, onClose, t]);

  // Filter commands based on query
  const filteredCommands = useMemo(() => {
    if (!query.trim()) return commands;
    
    const lowerQuery = query.toLowerCase();
    return commands.filter(cmd => {
      const matchLabel = cmd.label.toLowerCase().includes(lowerQuery);
      const matchDescription = cmd.description?.toLowerCase().includes(lowerQuery);
      const matchKeywords = cmd.keywords?.some(k => k.toLowerCase().includes(lowerQuery));
      return matchLabel || matchDescription || matchKeywords;
    });
  }, [commands, query]);

  // Group commands by category
  const groupedCommands = useMemo(() => {
    const groups: Record<string, CommandItem[]> = {
      navigation: [],
      actions: [],
      settings: [],
    };
    filteredCommands.forEach(cmd => {
      groups[cmd.category].push(cmd);
    });
    return groups;
  }, [filteredCommands]);

  // Reset selection when query changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
      setQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  // Scroll selected item into view
  useEffect(() => {
    if (listRef.current) {
      const selectedEl = listRef.current.querySelector('[data-selected="true"]');
      if (selectedEl) {
        selectedEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  // Keyboard navigation
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex(i => Math.min(i + 1, filteredCommands.length - 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(i => Math.max(i - 1, 0));
        break;
      case 'Enter':
        e.preventDefault();
        if (filteredCommands[selectedIndex]) {
          filteredCommands[selectedIndex].action();
        }
        break;
      case 'Escape':
        e.preventDefault();
        onClose();
        break;
    }
  }, [filteredCommands, selectedIndex, onClose]);

  // Global keyboard shortcut to open
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (isOpen) {
          onClose();
        }
      }
    };
    document.addEventListener('keydown', handleGlobalKeyDown);
    return () => document.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isOpen, onClose]);

  if (!mounted || !isOpen) return null;

  const categoryLabels: Record<string, string> = {
    navigation: 'Navigation',
    actions: 'Quick Actions',
    settings: t('nav.settings'),
  };

  const categoryIcons: Record<string, React.ComponentType<{ className?: string }>> = {
    navigation: Hash,
    actions: Zap,
    settings: Settings,
  };

  let flatIndex = 0;

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-start justify-center pt-[15vh]">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      />

      {/* Command Palette */}
      <div 
        className="relative w-full max-w-2xl mx-4 bg-surface-raised border border-surface-border rounded-2xl shadow-2xl overflow-hidden animate-scale-in"
        style={{ maxHeight: '70vh' }}
      >
        {/* Search Header */}
        <div className="flex items-center gap-3 px-4 py-4 border-b border-surface-border">
          <Search className="w-5 h-5 text-ink-faint flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search commands..."
            className="flex-1 bg-transparent text-ink text-lg placeholder:text-ink-faint outline-none"
          />
          <div className="flex items-center gap-1">
            <kbd className="px-2 py-1 text-xs font-medium text-ink-faint bg-surface-sunken border border-surface-border rounded">
              ESC
            </kbd>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-ink-faint hover:text-ink transition-colors rounded-lg hover:bg-surface-sunken"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Results */}
        <div ref={listRef} className="overflow-y-auto" style={{ maxHeight: 'calc(70vh - 72px)' }}>
          {filteredCommands.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <div className="w-12 h-12 rounded-full bg-surface-sunken flex items-center justify-center mx-auto mb-3">
                <Search className="w-6 h-6 text-ink-faint" />
              </div>
              <p className="text-ink-muted">No commands found</p>
              <p className="text-ink-faint text-sm mt-1">Try a different search term</p>
            </div>
          ) : (
            <div className="py-2">
              {(['navigation', 'actions', 'settings'] as const).map(category => {
                const items = groupedCommands[category];
                if (items.length === 0) return null;

                const CategoryIcon = categoryIcons[category];

                return (
                  <div key={category} className="mb-2">
                    <div className="flex items-center gap-2 px-4 py-2">
                      <CategoryIcon className="w-3.5 h-3.5 text-ink-faint" />
                      <span className="text-xs font-medium text-ink-faint uppercase tracking-wider">
                        {categoryLabels[category]}
                      </span>
                    </div>
                    {items.map(cmd => {
                      const isSelected = flatIndex === selectedIndex;
                      const currentIndex = flatIndex;
                      flatIndex++;

                      return (
                        <button
                          key={cmd.id}
                          data-selected={isSelected}
                          onClick={() => cmd.action()}
                          onMouseEnter={() => setSelectedIndex(currentIndex)}
                          className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                            isSelected 
                              ? 'bg-accent/10 text-ink' 
                              : 'text-ink-muted hover:bg-surface-sunken'
                          }`}
                        >
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                            isSelected 
                              ? 'bg-accent/20 text-accent' 
                              : 'bg-surface-sunken text-ink-faint'
                          }`}>
                            <cmd.icon className="w-5 h-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-medium truncate">{cmd.label}</div>
                            {cmd.description && (
                              <div className="text-sm text-ink-faint truncate">{cmd.description}</div>
                            )}
                          </div>
                          {cmd.shortcut && (
                            <kbd className="px-2 py-1 text-xs font-medium text-ink-faint bg-surface-sunken border border-surface-border rounded flex-shrink-0">
                              {cmd.shortcut}
                            </kbd>
                          )}
                          {isSelected && (
                            <ArrowRight className="w-4 h-4 text-accent flex-shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-surface-border bg-surface-sunken/50">
          <div className="flex items-center gap-4 text-xs text-ink-faint">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-surface-sunken border border-surface-border rounded">↑↓</kbd>
              Navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-surface-sunken border border-surface-border rounded">↵</kbd>
              Select
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-surface-sunken border border-surface-border rounded">ESC</kbd>
              {t('common.close')}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-ink-faint">
            <Command className="w-3.5 h-3.5" />
            <span>{t('app.name')}</span>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

// Hook to manage command palette state
export function useCommandPalette() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen(prev => !prev);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  return {
    isOpen,
    open: () => setIsOpen(true),
    close: () => setIsOpen(false),
    toggle: () => setIsOpen(prev => !prev),
  };
}
