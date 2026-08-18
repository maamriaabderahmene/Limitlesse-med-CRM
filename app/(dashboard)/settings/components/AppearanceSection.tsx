"use client";

import { useState, useEffect } from "react";
import { Sun, Moon, Monitor, Globe } from "lucide-react";
import { cn } from "@/lib/utils";
import { settingsClasses as cls } from "../classes";
import { useColorMode } from "@/app/src/theme";
import { TIMEZONES, LANGUAGES } from "../types";
import type { AppLanguage } from "@/lib/i18n";
import { changeLanguage, getCurrentLanguage } from "@/lib/i18n";

interface AppearanceSectionProps {
  onSave?: () => void;
}

export function AppearanceSection({ onSave }: AppearanceSectionProps) {
  const { mode, toggleColorMode } = useColorMode();
  const [language, setLanguage] = useState("en");
  const [timezone, setTimezone] = useState("Africa/Algiers");

  // Load preferences on mount
  useEffect(() => {
    // Load from localStorage or API
    const savedLang = getCurrentLanguage();
    const savedTz =
      localStorage.getItem("mm-pharma-timezone") || "Africa/Algiers";
    setLanguage(savedLang);
    setTimezone(savedTz);
  }, []);

  const handleThemeChange = (newMode: "light" | "dark" | "system") => {
    if (newMode !== 'system') {
      // Only toggle if it's not system mode (simplified)
      if (newMode !== mode) toggleColorMode();
    }
    onSave?.();
  };

  const handleLanguageChange = (newLang: string) => {
    setLanguage(newLang);
    changeLanguage(newLang as AppLanguage);
    onSave?.();
  };

  const handleTimezoneChange = (newTz: string) => {
    setTimezone(newTz);
    localStorage.setItem("mm-pharma-timezone", newTz);
    onSave?.();
  };

  const themeOptions = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ];

  return (
    <div className={cls.section}>
      <div className={cls.sectionHeader}>
        <div>
          <h2 className={cls.sectionTitle}>Appearance</h2>
          <p className={cls.sectionDescription}>
            Customize how LimitlesseMed CRM looks and feels
          </p>
        </div>
      </div>

      <div className={cls.sectionBody}>
        {/* Theme Selection */}
        <div className={cls.formGroup}>
          <label className={cls.label}>Theme</label>
          <div className="flex gap-3">
            {themeOptions.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                onClick={() =>
                  handleThemeChange(value as "light" | "dark" | "system")
                }
                className={cn(
                  "flex-1 flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all",
                  mode === value
                    ? "border-accent bg-accent/5"
                    : "border-surface-border hover:border-accent/30 bg-surface-sunken",
                )}
              >
                <Icon
                  className={cn(
                    "w-6 h-6",
                    mode === value ? "text-accent" : "text-ink-muted",
                  )}
                />
                <span
                  className={cn(
                    "text-sm font-medium",
                    mode === value ? "text-accent" : "text-ink-muted",
                  )}
                >
                  {label}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className={cls.grid}>
          {/* Language */}
          <div className={cls.formGroup}>
            <label htmlFor="language" className={cls.label}>
              <Globe className="w-4 h-4 inline mr-2" />
              Language
            </label>
            <select
              id="language"
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className={cls.select}
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.value} value={lang.value}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          {/* Timezone */}
          <div className={cls.formGroup}>
            <label htmlFor="timezone" className={cls.label}>
              Timezone
            </label>
            <select
              id="timezone"
              value={timezone}
              onChange={(e) => handleTimezoneChange(e.target.value)}
              className={cls.select}
            >
              {TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AppearanceSection;
