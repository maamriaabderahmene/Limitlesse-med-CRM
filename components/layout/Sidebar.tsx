'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useSidebarStore } from '@/store/useSidebarStore';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import {
  Building2,
  Users,
  Briefcase,
  BarChart3,
  Shield,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Sparkles,
  UserPlus,
  ClipboardList,
  Library,
  Upload,
  Smartphone,
  KeyRound,
  FileText,
  MessageSquare,
  Package,
  Megaphone,
  Clock,
  History,
} from 'lucide-react';
import { useAgentSession } from '@/hooks/useAgentSession';

const DIVIDER = '___DIVIDER___';

interface NavItemConfig {
  key: string;
  href: string;
  icon: React.ElementType;
  roles: string[];
  shortcut?: string;
}

const NAV_ITEMS: Array<NavItemConfig | typeof DIVIDER> = [
  { key: 'nav.businesses',   href: '/businesses',   icon: Building2,     roles: ['ADMIN', 'CC', 'COMMERCIAL'], shortcut: '⌘1' },
  { key: 'nav.clients',      href: '/clients',      icon: UserPlus,      roles: ['ADMIN', 'CC', 'COMMERCIAL'], shortcut: '⌘2' },
  { key: 'nav.products',     href: '/products',     icon: Package,       roles: ['ADMIN', 'CC', 'COMMERCIAL'], shortcut: '⌘3' },
  { key: 'nav.surveys',      href: '/surveys',      icon: ClipboardList, roles: ['ADMIN', 'CC', 'COMMERCIAL'], shortcut: '⌘4' },
  { key: 'nav.social',       href: '/social',       icon: Megaphone,     roles: ['ADMIN', 'CC', 'COMMERCIAL'], shortcut: '⌘5' },
  DIVIDER,
  { key: 'nav.surveyTypes', href: '/survey-types', icon: Library,       roles: ['ADMIN'], shortcut: '⌘4' },
  { key: 'nav.surveyAnalytics', href: '/surveys/analytics', icon: BarChart3, roles: ['ADMIN'], shortcut: '⌘A' },
  { key: 'nav.workers',      href: '/workers',      icon: Users,         roles: ['ADMIN'], shortcut: '⌘5' },
  { key: 'nav.commercials',  href: '/commercials',  icon: Briefcase,     roles: ['ADMIN'], shortcut: '⌘6' },
  { key: 'nav.performance',  href: '/performance',  icon: BarChart3,     roles: ['ADMIN'], shortcut: '⌘7' },
  { key: 'nav.import',       href: '/import',       icon: Upload,        roles: ['ADMIN'], shortcut: '⌘8' },
  { key: 'nav.audit',        href: '/audit',        icon: Shield,        roles: ['ADMIN'], shortcut: '⌘9' },
  { key: 'nav.settings',     href: '/settings',     icon: Settings,      roles: ['ADMIN', 'CC', 'COMMERCIAL'] },
];

const whatsappNavItems: NavItemConfig[] = [
  { key: 'whatsapp.signIn', href: '/whatsapp/signin', icon: KeyRound, roles: ['ADMIN', 'CC', 'COMMERCIAL'] },
  { key: 'whatsapp.conversations', href: '/whatsapp/conversations', icon: MessageSquare, roles: ['ADMIN', 'CC', 'COMMERCIAL'] },
  { key: 'whatsapp.templates', href: '/whatsapp/templates', icon: FileText, roles: ['ADMIN', 'CC', 'COMMERCIAL'] },
  { key: 'whatsapp.campaigns', href: '/whatsapp/campaigns', icon: Megaphone, roles: ['ADMIN', 'CC', 'COMMERCIAL'] },
  { key: 'whatsapp.clients', href: '/whatsapp/clients', icon: UserPlus, roles: ['ADMIN', 'CC', 'COMMERCIAL'] },
  { key: 'whatsapp.businesses', href: '/whatsapp/businesses', icon: Building2, roles: ['ADMIN', 'CC', 'COMMERCIAL'] },
  { key: 'whatsapp.queue', href: '/whatsapp/queue', icon: Clock, roles: ['ADMIN', 'CC', 'COMMERCIAL'] },
  { key: 'whatsapp.history', href: '/whatsapp/history', icon: History, roles: ['ADMIN', 'CC', 'COMMERCIAL'] },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { collapsed, toggle } = useSidebarStore();
  const role = (session?.user as Record<string, unknown>)?.role as string;
  const { t } = useTranslation();
  const [whatsappExpanded, setWhatsappExpanded] = useState(true);
  const { status } = useAgentSession();

  const filteredItems = NAV_ITEMS.filter((item) => {
    if (item === DIVIDER) return true;
    return item.roles.includes(role);
  });

  const showWhatsApp = role === 'ADMIN' || role === 'CC' || role === 'COMMERCIAL';

  const agentStatusColor = status === 'connected' ? 'bg-green-500' : status === 'disconnected' || status === 'error' ? 'bg-red-500' : 'bg-gray-400';

  return (
    <aside
      className={cn(
        'fixed left-0 top-0 h-screen bg-surface-raised border-r border-surface-border flex flex-col z-40',
        'transition-all duration-300 ease-out-expo',
        collapsed ? 'w-[var(--sidebar-collapsed)]' : 'w-[var(--sidebar-width)]'
      )}
    >
      {/* Logo */}
      <div className={cn(
        'h-[var(--navbar-height)] flex items-center border-b border-surface-border px-4',
        'transition-all duration-300',
        collapsed ? 'justify-center' : 'gap-3'
      )}>
        <div className="relative">
          <Image
            src="/logo.jpg"
            alt="Limitlesse Med"
            width={160}
            height={48}
            className={cn(
              'flex-shrink-0 w-auto rounded-lg object-contain transition-all duration-300',
              collapsed ? 'h-7 w-7' : 'h-8'
            )}
            priority
          />
          <div className="absolute inset-0 blur-xl opacity-30 bg-accent rounded-full pointer-events-none" />
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto scrollbar-thin">
        {filteredItems.map((item, index) => {
          if (item === DIVIDER) {
            return collapsed ? null : (
              <div key={`divider-${index}`} className="my-3 border-t border-surface-border" />
            );
          }

          const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium',
                'transition-all duration-200 ease-out-expo group',
                isActive
                  ? 'bg-accent/10 text-accent'
                  : 'text-ink-muted hover:bg-surface-overlay hover:text-ink',
                collapsed && 'justify-center px-0'
              )}
              style={{ 
                animationDelay: `${index * 50}ms`,
              }}
              title={collapsed ? t(item.key) : undefined}
            >
              {isActive && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-accent rounded-r-full" />
              )}
              
              <div className={cn(
                'relative flex items-center justify-center',
                isActive && 'drop-shadow-[0_0_8px_var(--accent-glow)]'
              )}>
                <item.icon className={cn(
                  'w-5 h-5 flex-shrink-0 transition-all duration-200',
                  isActive ? 'text-accent' : 'text-ink-faint group-hover:text-ink-muted',
                  'group-hover:scale-110'
                )} />
              </div>
              
              {!collapsed && (
                <span className="animate-fade-in truncate">
                  {t(item.key)}
                </span>
              )}
              
              {!collapsed && item.shortcut && (
                <span className={cn(
                  'ml-auto text-2xs px-1.5 py-0.5 rounded bg-surface-overlay text-ink-faint',
                  'opacity-0 group-hover:opacity-100 transition-opacity',
                  'font-mono'
                )}>
                  {item.shortcut}
                </span>
              )}
              
              {isActive && !collapsed && (
                <div className="ml-auto w-2 h-2 rounded-full bg-accent animate-glow-pulse" />
              )}
            </Link>
          );
        })}

        {/* WhatsApp Collapsible Section */}
        {showWhatsApp && !collapsed && (
          <div className="mb-1">
            <button
              onClick={() => setWhatsappExpanded(!whatsappExpanded)}
              className={cn(
                'w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium',
                'transition-all duration-200 ease-out-expo group',
                'text-ink-muted hover:bg-surface-overlay hover:text-ink'
              )}
            >
              <Smartphone className="w-5 h-5 text-ink-faint group-hover:text-ink-muted" />
              <span className="flex-1 text-left truncate">{t('whatsapp.nav')}</span>
              <span className={`w-2 h-2 rounded-full ${agentStatusColor}`} />
              <ChevronDown
                size={16}
                className={cn(
                  'text-ink-faint transition-transform duration-200',
                  !whatsappExpanded && '-rotate-90'
                )}
              />
            </button>

            {whatsappExpanded && (
              <div className="ml-2 pl-2 border-l border-surface-border space-y-0.5 mt-0.5">
                {whatsappNavItems
                  .filter((item) => item.roles.includes(role))
                  .map((item) => {
                    const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium',
                          'transition-all duration-200 ease-out-expo group',
                          isActive
                            ? 'bg-accent/10 text-accent'
                            : 'text-ink-muted hover:bg-surface-overlay hover:text-ink'
                        )}
                      >
                        <item.icon className={cn(
                          'w-4 h-4 flex-shrink-0',
                          isActive ? 'text-accent' : 'text-ink-faint'
                        )} />
                        <span className="truncate">{t(item.key)}</span>
                        {isActive && (
                          <div className="ml-auto w-1.5 h-1.5 rounded-full bg-accent" />
                        )}
                      </Link>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {/* Show WhatsApp icon in collapsed mode */}
        {showWhatsApp && collapsed && (
          <div className="space-y-1">
            <div className="flex justify-center py-1 relative">
              <Smartphone className="w-5 h-5 text-ink-faint" />
              <span className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full ${agentStatusColor}`} />
            </div>
            {whatsappNavItems
              .filter((item) => item.roles.includes(role))
              .map((item) => {
                const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'flex justify-center rounded-xl px-0 py-2 text-sm font-medium',
                      'transition-all duration-200',
                      isActive ? 'bg-accent/10 text-accent' : 'text-ink-muted hover:bg-surface-overlay'
                    )}
                    title={t(item.key)}
                  >
                    <item.icon className="w-5 h-5" />
                  </Link>
                );
              })}
          </div>
        )}
      </nav>

      {/* Quick Actions Section */}
      {!collapsed && (
        <div className="px-3 py-4 border-t border-surface-border">
          <div className="card-interactive p-3 bg-gradient-accent/5">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-4 h-4 text-accent" />
              <span className="text-xs font-semibold text-accent">ProTip</span>
            </div>
            <p className="text-2xs text-ink-muted leading-relaxed">
              Press <kbd className="px-1 py-0.5 bg-surface-overlay rounded text-accent font-mono">⌘K</kbd> for quick search
            </p>
          </div>
        </div>
      )}

      {/* Collapse toggle */}
      <div className="p-3 border-t border-surface-border">
        <button
          onClick={toggle}
          className={cn(
            'w-full flex items-center justify-center p-2.5 rounded-xl',
            'text-ink-faint hover:text-accent hover:bg-accent-muted',
            'transition-all duration-200 ease-out-expo',
            'group'
          )}
          title={collapsed ? t('common.more') : t('common.less')}
        >
          <div className="relative">
            {collapsed ? (
              <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            ) : (
              <ChevronLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            )}
          </div>
          {!collapsed && (
            <span className="ml-2 text-xs animate-fade-in">{t('common.less')}</span>
          )}
        </button>
      </div>
    </aside>
  );
}
