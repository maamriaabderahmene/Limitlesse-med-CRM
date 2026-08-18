'use client';

import { useState, useEffect, useCallback } from 'react';
import { Bell, Mail, ClipboardCheck, RefreshCw, UserPlus, Clock, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { settingsClasses as cls } from '../classes';
import { useTranslation } from 'react-i18next';

interface ToggleItemProps {
  title: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

function ToggleItem({ title, description, checked, onChange, disabled }: ToggleItemProps) {
  return (
    <div className={cls.toggleGroup}>
      <div className={cls.toggleLabel}>
        <p className={cls.toggleTitle}>{title}</p>
        {description && <p className={cls.toggleDescription}>{description}</p>}
      </div>
      <button
        type="button"
        onClick={() => !disabled && onChange(!checked)}
        disabled={disabled}
        className={cn(cls.toggle, checked && cls.toggleActive, disabled && 'opacity-50 cursor-not-allowed')}
        role="switch"
        aria-checked={checked}
      >
        <span className={cn(cls.toggleKnob, checked && cls.toggleKnobActive)} />
      </button>
    </div>
  );
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    console.log('[Notifications] Service worker registered');
    return reg;
  } catch (err) {
    console.error('[Notifications] Service worker registration failed:', err);
    return null;
  }
}

let cachedVapidKey: string | null | undefined;

async function getVapidPublicKey(): Promise<string | null> {
  if (cachedVapidKey !== undefined) return cachedVapidKey;
  try {
    const res = await fetch('/api/vapid-public-key');
    if (!res.ok) {
      console.error('[Notifications] VAPID key API returned:', res.status);
      cachedVapidKey = null;
      return null;
    }
    const data: { publicKey: string | null } = await res.json();
    cachedVapidKey = data.publicKey;
    return cachedVapidKey as string | null;
  } catch (err) {
    console.error('[Notifications] Failed to fetch VAPID key:', err);
    cachedVapidKey = null;
    return null;
  }
}

async function subscribeToPush(swReg: ServiceWorkerRegistration) {
  const vapidKey = await getVapidPublicKey();
  if (!vapidKey) {
    console.warn('[Notifications] VAPID public key not configured — push subscription skipped');
    return null;
  }
  try {
    const sub = await swReg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidKey),
    });
    const keyLength = urlBase64ToUint8Array(vapidKey).length;
    console.log('[Notifications] Push subscribed, VAPID key length:', keyLength, '(expected: 65)');
    const res = await fetch('/api/notifications/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(sub.toJSON()),
    });
    if (!res.ok) {
      console.error('[Notifications] Subscribe endpoint returned:', res.status, await res.text());
    }
    return sub;
  } catch (err) {
    console.error('[Notifications] subscribeToPush failed:', err);
    return null;
  }
}

async function unsubscribeFromPush() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      const res = await fetch('/api/notifications/subscribe', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ endpoint: sub.endpoint }),
      });
      if (!res.ok) {
        console.error('[Notifications] Unsubscribe endpoint returned:', res.status);
      }
      await sub.unsubscribe();
      console.log('[Notifications] Unsubscribed from push');
    }
  } catch (err) {
    console.error('[Notifications] unsubscribeFromPush failed:', err);
  }
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const arr = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    arr[i] = rawData.charCodeAt(i);
  }
  return arr;
}

interface NotificationPreferences {
  browser: boolean;
  email: boolean;
  taskAssigned: boolean;
  statusChanged: boolean;
  clientAssigned: boolean;
  autoAbsent: boolean;
  systemAlerts: boolean;
}

const DEFAULT_PREFERENCES: NotificationPreferences = {
  browser: true,
  email: false,
  taskAssigned: true,
  statusChanged: true,
  clientAssigned: true,
  autoAbsent: true,
  systemAlerts: true,
};

interface NotificationsSectionProps {
  onSave?: () => void;
}

export function NotificationsSection({ onSave }: NotificationsSectionProps) {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<NotificationPreferences>(DEFAULT_PREFERENCES);
  const [permissionStatus, setPermissionStatus] = useState<NotificationPermission>('default');
  const [pushSupported, setPushSupported] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);

  useEffect(() => {
    const supported = 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
    setPushSupported(supported);

    if ('Notification' in window) {
      setPermissionStatus(Notification.permission);
    }

    if (supported) {
      registerServiceWorker();
    }

    fetch('/api/settings/preferences')
      .then((r) => r.json())
      .then((res) => {
        if (res.success && res.data?.notifications) {
          setSettings((prev) => ({ ...prev, ...res.data.notifications }));
        }
      })
      .catch((err) => console.error('[Notifications] Failed to load preferences:', err));
  }, []);

  const updateSetting = useCallback(async (key: keyof NotificationPreferences, value: boolean) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setSaving(true);
    try {
      const res = await fetch('/api/settings/preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notifications: { [key]: value } }),
      });
      if (!res.ok) {
        console.error('[Notifications] Failed to save preference:', key, value, res.status);
        setSettings((prev) => ({ ...prev, [key]: !value }));
      }
    } catch (err) {
      console.error('[Notifications] Error saving preference:', key, value, err);
      // revert on failure
      setSettings((prev) => ({ ...prev, [key]: !value }));
    }
    setSaving(false);
    onSave?.();
  }, [onSave]);

  const requestPermission = async () => {
    if (!('Notification' in window)) return;
    const permission = await Notification.requestPermission();
    setPermissionStatus(permission);
    if (permission === 'granted') {
      updateSetting('browser', true);
      const reg = await registerServiceWorker();
      if (reg) {
        await subscribeToPush(reg);
      }
    }
  };

  const sendTestNotification = async () => {
    setSendingTest(true);
    try {
      const res = await fetch('/api/notifications/test', { method: 'POST' });
      if (!res.ok) {
        const body = await res.text();
        console.error('[Notifications] Test notification failed:', res.status, body);
      } else {
        console.log('[Notifications] Test notification sent successfully');
      }
    } catch (err) {
      console.error('[Notifications] Test notification error:', err);
    }
    setSendingTest(false);
  };

  const handleBrowserToggle = async (value: boolean) => {
    if (!value) {
      await unsubscribeFromPush();
    }
    updateSetting('browser', value);
  };

  const notificationTypes = [
    { key: 'taskAssigned' as const, title: t('notifications.taskAssigned'), description: t('notifications.taskAssignedDesc'), icon: ClipboardCheck },
    { key: 'statusChanged' as const, title: t('notifications.statusChanged'), description: t('notifications.statusChangedDesc'), icon: RefreshCw },
    { key: 'clientAssigned' as const, title: t('notifications.clientAssigned'), description: t('notifications.clientAssignedDesc'), icon: UserPlus },
    { key: 'autoAbsent' as const, title: t('notifications.autoAbsent'), description: t('notifications.autoAbsentDesc'), icon: Clock },
    { key: 'systemAlerts' as const, title: t('notifications.systemAlerts'), description: t('notifications.systemAlertsDesc'), icon: AlertTriangle },
  ];

  return (
    <div className={cls.section}>
      <div className={cls.sectionHeader}>
        <div>
          <h2 className={cls.sectionTitle}>{t('notifications.title')}</h2>
          <p className={cls.sectionDescription}>{t('notifications.description')}</p>
        </div>
      </div>

      <div className={cls.sectionBody}>
        {/* Browser Notifications */}
        <div className={cls.formGroup}>
          <h3 className="text-sm font-semibold text-ink mb-4 flex items-center gap-2">
            <Bell className="w-4 h-4" />
            {t('notifications.browser')}
          </h3>

          {permissionStatus === 'denied' && (
            <div className={cn(cls.infoCard, 'mb-4 border-danger/20 bg-danger/5')}>
              <AlertTriangle className={cn(cls.infoIcon, 'text-danger')} />
              <p className={cls.infoText}>{t('notifications.permissionDenied')}</p>
            </div>
          )}

          {!pushSupported && permissionStatus !== 'denied' && (
            <div className={cn(cls.infoCard, 'mb-4 border-warning/20 bg-warning/5')}>
              <XCircle className={cn(cls.infoIcon, 'text-warning')} />
              <p className={cls.infoText}>{t('notifications.pushUnsupported')}</p>
            </div>
          )}

          {permissionStatus === 'default' && pushSupported && (
            <div className={cn(cls.infoCard, 'mb-4')}>
              <Bell className={cls.infoIcon} />
              <div>
                <p className={cls.infoText}>{t('notifications.enablePush')}</p>
                <button
                  onClick={requestPermission}
                  className="mt-2 text-sm font-medium text-accent hover:underline"
                >
                  {t('notifications.enableButton')}
                </button>
              </div>
            </div>
          )}

          {permissionStatus === 'granted' && (
            <div className={cn(cls.infoCard, 'mb-4 border-success/20 bg-success/5')}>
              <CheckCircle className={cn(cls.infoIcon, 'text-success')} />
              <p className={cls.infoText}>{t('notifications.pushActive')}</p>
            </div>
          )}

          <ToggleItem
            title={t('notifications.browserToggle')}
            description={t('notifications.browserToggleDesc')}
            checked={settings.browser && permissionStatus === 'granted'}
            onChange={handleBrowserToggle}
            disabled={permissionStatus !== 'granted'}
          />
        </div>

        {/* Test notification button */}
        <div className={cls.formGroup}>
          <button
            onClick={sendTestNotification}
            disabled={sendingTest || permissionStatus !== 'granted'}
            className="flex items-center gap-2 text-sm font-medium text-accent hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {sendingTest ? t('common.sending') : t('notifications.sendTest')}
          </button>
        </div>

        {/* Email Notifications */}
        <div className={cls.formGroup}>
          <h3 className="text-sm font-semibold text-ink mb-4 flex items-center gap-2">
            <Mail className="w-4 h-4" />
            {t('notifications.email')}
          </h3>
          <ToggleItem
            title={t('notifications.emailToggle')}
            description={t('notifications.emailToggleDesc')}
            checked={settings.email}
            onChange={(v) => updateSetting('email', v)}
          />
        </div>

        {/* Notification Types */}
        <div className={cls.formGroup}>
          <h3 className="text-sm font-semibold text-ink mb-4">{t('notifications.types')}</h3>
          {notificationTypes.map(({ key, title, description, icon: Icon }) => (
            <div key={key} className={cls.toggleGroup}>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-surface-sunken flex items-center justify-center">
                  <Icon className="w-4 h-4 text-ink-muted" />
                </div>
                <div className={cls.toggleLabel}>
                  <p className={cls.toggleTitle}>{title}</p>
                  <p className={cls.toggleDescription}>{description}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => updateSetting(key, !settings[key])}
                className={cn(cls.toggle, settings[key] && cls.toggleActive)}
                role="switch"
                aria-checked={settings[key]}
              >
                <span className={cn(cls.toggleKnob, settings[key] && cls.toggleKnobActive)} />
              </button>
            </div>
          ))}
        </div>

        {saving && (
          <p className="text-xs text-ink-faint text-right mt-2">{t('common.saving')}</p>
        )}
      </div>
    </div>
  );
}

export default NotificationsSection;
