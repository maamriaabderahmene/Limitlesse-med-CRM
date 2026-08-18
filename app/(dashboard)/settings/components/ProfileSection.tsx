"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { cn } from "@/lib/utils";
import { settingsClasses as cls } from "../classes";
import { ProfileUpdateData } from "../types";

interface ProfileSectionProps {
  onSave?: () => void;
}

export function ProfileSection({ onSave }: ProfileSectionProps) {
  const { t } = useTranslation();
  const { data: session, update } = useSession();
  const queryClient = useQueryClient();
  const user = session?.user as Record<string, unknown> | undefined;

  const [formData, setFormData] = useState<ProfileUpdateData>({
    fullName: (user?.name as string) || "",
    email: (user?.email as string) || "",
    phone: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const updateProfileMutation = useMutation({
    mutationFn: async (data: ProfileUpdateData) => {
      const res = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error?.message || "Failed to update profile");
      }
      return res.json();
    },
    onSuccess: () => {
      update(); // Refresh session
      queryClient.invalidateQueries({ queryKey: ["user-profile"] });
      onSave?.();
    },
    onError: (error: Error) => {
      setErrors({ submit: error.message });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    // Validation
    const newErrors: Record<string, string> = {};
    if (!formData.fullName?.trim()) {
      newErrors.fullName = t("validation.required", { field: t("profile.fullName") });
    }
    if (!formData.email?.trim()) {
      newErrors.email = t("validation.required", { field: t("auth.email") });
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = t("validation.invalidEmail");
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    updateProfileMutation.mutate(formData);
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className={cls.section}>
      <div className={cls.sectionHeader}>
        <div>
          <h2 className={cls.sectionTitle}>{t("settings.profile")}</h2>
          <p className={cls.sectionDescription}>
            {t("settings.profileDescription")}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className={cls.sectionBody}>
        {/* Avatar */}
        <div className={cn(cls.formGroup, cls.avatarSection)}>
          {user?.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.image as string}
              alt={t("settings.avatar")}
              className={cls.avatarImage}
            />
          ) : (
            <div className={cls.avatar}>
              {getInitials((user?.name as string) || "U")}
            </div>
          )}
          <div className={cls.avatarActions}>
            <button type="button" className={cls.avatarUploadBtn}>
              <Camera className="w-4 h-4 inline mr-2" />
              {t("settings.uploadPhoto")}
            </button>
            {user?.image ? (
              <button type="button" className={cls.avatarRemoveBtn}>
                {t("common.delete")}
              </button>
            ) : null}
            <span className={cls.helpText}>{t("settings.uploadHint")}</span>
          </div>
        </div>

        <div className={cls.grid}>
          {/* Full Name */}
          <div className={cls.formGroup}>
            <label htmlFor="fullName" className={cls.label}>
              {t("settings.fullName")}
            </label>
            <input
              id="fullName"
              type="text"
              value={formData.fullName}
              onChange={(e) =>
                setFormData({ ...formData, fullName: e.target.value })
              }
              className={cn(cls.input, errors.fullName && cls.inputError)}
              placeholder={t("settings.fullNamePlaceholder")}
            />
            {errors.fullName && (
              <p className={cls.errorText}>{errors.fullName}</p>
            )}
          </div>

          {/* Email */}
          <div className={cls.formGroup}>
            <label htmlFor="email" className={cls.label}>
              {t("auth.email")}
            </label>
            <input
              id="email"
              type="email"
              value={formData.email}
              onChange={(e) =>
                setFormData({ ...formData, email: e.target.value })
              }
              className={cn(cls.input, errors.email && cls.inputError)}
              placeholder={t("settings.emailPlaceholder")}
            />
            {errors.email && <p className={cls.errorText}>{errors.email}</p>}
          </div>

          {/* Phone */}
          <div className={cls.formGroup}>
            <label htmlFor="phone" className={cls.label}>
              {t("business.phone")}
              <span className={cls.labelHint}>{t("common.optional")}</span>
            </label>
            <input
              id="phone"
              type="tel"
              value={formData.phone}
              onChange={(e) =>
                setFormData({ ...formData, phone: e.target.value })
              }
              className={cls.input}
              placeholder="+213 XX XXX XXXX"
            />
          </div>

          {/* Role (read-only) */}
          <div className={cls.formGroup}>
            <label className={cls.label}>
              {t("worker.role")}
              <span className={cls.labelHint}>{t("common.readOnly")}</span>
            </label>
            <input
              type="text"
              value={(user?.role as string) || t("common.none")}
              disabled
              className={cn(cls.input, "opacity-60 cursor-not-allowed")}
            />
          </div>
        </div>

        {/* Submit error */}
        {errors.submit && (
          <p className={cn(cls.errorText, "mt-4")}>{errors.submit}</p>
        )}

        {/* Actions */}
        <div className={cls.btnGroup}>
          <button
            type="submit"
            disabled={updateProfileMutation.isPending}
            className={cls.primaryBtn}
          >
            {updateProfileMutation.isPending ? t("common.saving") : t("common.save")}
          </button>
        </div>
      </form>
    </div>
  );
}

export default ProfileSection;
