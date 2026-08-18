export interface UserProfile {
  _id: string;
  userId: string;
  username: string;
  email: string;
  fullName: string;
  role: string;
  wilayaScope: string[];
  isActive: boolean;
  isPresent: boolean;
  avatar?: string;
  phone?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  language: 'en' | 'fr' | 'ar';
  timezone: string;
  notifications: {
    browser: boolean;
    email: boolean;
    taskAssigned: boolean;
    statusChanged: boolean;
    clientAssigned: boolean;
    autoAbsent: boolean;
    systemAlerts: boolean;
  };
}

export interface SessionInfo {
  _id: string;
  device: string;
  browser: string;
  ip: string;
  lastActive: string;
  isCurrent: boolean;
}

export interface PasswordChangeData {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ProfileUpdateData {
  fullName?: string;
  email?: string;
  phone?: string;
  wilayaScope?: string[];
}

export interface SettingsSection {
  id: string;
  title: string;
  description: string;
  icon: string;
}

export const TIMEZONES = [
  { value: 'Africa/Algiers', label: 'Algiers (GMT+1)' },
  { value: 'Europe/Paris', label: 'Paris (GMT+1/+2)' },
  { value: 'Europe/London', label: 'London (GMT/+1)' },
  { value: 'America/New_York', label: 'New York (GMT-5/-4)' },
  { value: 'UTC', label: 'UTC' },
];

export const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'fr', label: 'Français' },
  { value: 'ar', label: 'العربية' },
];
