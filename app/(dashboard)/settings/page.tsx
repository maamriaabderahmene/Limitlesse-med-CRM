'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Settings, User, Palette, Bell, Shield, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { settingsClasses as cls } from './classes';
import { ProfileSection } from './components/ProfileSection';
import { AppearanceSection } from './components/AppearanceSection';
import { NotificationsSection } from './components/NotificationsSection';
import { SecuritySection } from './components/SecuritySection';
import { SessionSection } from './components/SessionSection';

type SettingsTab = 'profile' | 'appearance' | 'notifications' | 'security' | 'session';

export default function SettingsPage() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');

  const tabs: { id: SettingsTab; label: string; icon: typeof User }[] = [
    { id: 'profile', label: t('settings.profile'), icon: User },
    { id: 'appearance', label: t('settings.appearance'), icon: Palette },
    { id: 'notifications', label: t('nav.notifications'), icon: Bell },
    { id: 'security', label: t('settings.security'), icon: Shield },
    { id: 'session', label: t('settings.session'), icon: Clock },
  ];

  const renderSection = () => {
    switch (activeTab) {
      case 'profile':
        return <ProfileSection />;
      case 'appearance':
        return <AppearanceSection />;
      case 'notifications':
        return <NotificationsSection />;
      case 'security':
        return <SecuritySection />;
      case 'session':
        return <SessionSection />;
      default:
        return null;
    }
  };

  return (
    <div className={cls.page}>
      <div className={cls.container}>
        {/* Header */}
        <header className={cls.header}>
          <h1 className={cls.title}>
            <Settings className={cls.titleIcon} />
            {t('settings.title')}
          </h1>
          <p className={cls.subtitle}>{t('settings.customize')}</p>
        </header>

        {/* Navigation tabs */}
        <nav className={cls.tabs}>
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={cn(cls.tab, activeTab === id && cls.tabActive)}
            >
              <Icon className={cls.tabIcon} />
              {label}
            </button>
          ))}
        </nav>

        {/* Active section */}
        <div className="animate-fade-in">
          {renderSection()}
        </div>
      </div>
    </div>
  );
}
