'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import {
  Building2,
  UserPlus,
  ClipboardList,
  BarChart3,
  Users,
} from 'lucide-react';
import { Role } from '@/types';

interface NavItem {
  href: string;
  key: string;
  icon: React.ElementType;
}

const ALL_ITEMS: Record<string, NavItem> = {
  businesses: { href: '/businesses', key: 'nav.businesses', icon: Building2 },
  clients: { href: '/clients', key: 'nav.clients', icon: UserPlus },
  surveys: { href: '/surveys', key: 'nav.surveys', icon: ClipboardList },
  performance: { href: '/performance', key: 'nav.performance', icon: BarChart3 },
  workers: { href: '/workers', key: 'nav.workers', icon: Users },
};

const MOBILE_NAV: Record<string, NavItem[]> = {
  [Role.ADMIN]: [
    ALL_ITEMS.businesses,
    ALL_ITEMS.performance,
    ALL_ITEMS.workers,
    ALL_ITEMS.clients,
    ALL_ITEMS.surveys,
  ],
  [Role.CC]: [
    ALL_ITEMS.businesses,
    ALL_ITEMS.clients,
    ALL_ITEMS.surveys,
  ],
  [Role.COMMERCIAL]: [
    ALL_ITEMS.businesses,
    ALL_ITEMS.clients,
    ALL_ITEMS.surveys,
  ],
};

export default function BottomNav() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = (session?.user as Record<string, unknown>)?.role as string;
  const { t } = useTranslation();
  const items = MOBILE_NAV[role] ?? [];

  if (items.length === 0) return null;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-surface-raised border-t border-surface-border lg:hidden safe-area-bottom">
      <div className="flex items-center justify-around h-14 px-2">
        {items.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl min-w-0 flex-1',
                'transition-all duration-200',
                isActive
                  ? 'text-accent'
                  : 'text-ink-faint hover:text-ink-muted'
              )}
            >
              <item.icon className={cn('w-5 h-5', isActive && 'drop-shadow-[0_0_6px_var(--accent-glow)]')} />
              <span className={cn('text-[10px] font-medium truncate max-w-full', isActive && 'font-semibold')}>
                {t(item.key)}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
