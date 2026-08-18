'use client';

import { useState, useMemo } from 'react';
import { Lock, Eye, EyeOff, Shield, Check } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { signOut } from 'next-auth/react';
import { cn } from '@/lib/utils';
import { settingsClasses as cls } from '../classes';
import { PasswordChangeData } from '../types';

interface SecuritySectionProps {
  onSave?: () => void;
}

export function SecuritySection({ onSave }: SecuritySectionProps) {
  const [formData, setFormData] = useState<PasswordChangeData>({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState(false);

  // Password strength calculation
  const passwordStrength = useMemo(() => {
    const password = formData.newPassword;
    if (!password) return 0;
    
    let strength = 0;
    if (password.length >= 8) strength++;
    if (password.length >= 12) strength++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength++;
    if (/\d/.test(password)) strength++;
    if (/[^a-zA-Z\d]/.test(password)) strength++;
    
    return Math.min(strength, 4);
  }, [formData.newPassword]);

  const strengthLabels = ['', 'Weak', 'Fair', 'Good', 'Strong'];
  const strengthColors = ['', cls.passwordStrengthWeak, cls.passwordStrengthMedium, cls.passwordStrengthMedium, cls.passwordStrengthStrong];

  const changePasswordMutation = useMutation({
    mutationFn: async (data: PasswordChangeData) => {
      const res = await fetch('/api/settings/password', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: data.currentPassword,
          newPassword: data.newPassword,
        }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error?.message || 'Failed to change password');
      }
      return res.json();
    },
    onSuccess: () => {
      setSuccess(true);
      setFormData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      onSave?.();
      setTimeout(() => setSuccess(false), 5000);
    },
    onError: (error: Error) => {
      setErrors({ submit: error.message });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setSuccess(false);

    // Validation
    const newErrors: Record<string, string> = {};
    if (!formData.currentPassword) {
      newErrors.currentPassword = 'Current password is required';
    }
    if (!formData.newPassword) {
      newErrors.newPassword = 'New password is required';
    } else if (formData.newPassword.length < 8) {
      newErrors.newPassword = 'Password must be at least 8 characters';
    }
    if (formData.newPassword !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    changePasswordMutation.mutate(formData);
  };

  const handleSignOutAll = async () => {
    if (confirm('This will sign you out of all other devices. Continue?')) {
      // TODO: Call API to invalidate all sessions
      await signOut({ callbackUrl: '/signin' });
    }
  };

  return (
    <div className={cls.section}>
      <div className={cls.sectionHeader}>
        <div>
          <h2 className={cls.sectionTitle}>Security</h2>
          <p className={cls.sectionDescription}>Manage your password and security settings</p>
        </div>
      </div>

      <div className={cls.sectionBody}>
        {/* Success message */}
        {success && (
          <div className={cn(cls.infoCard, 'mb-6 border-success/20 bg-success/5')}>
            <Check className={cn(cls.infoIcon, 'text-success')} />
            <p className={cls.infoText}>Password changed successfully!</p>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <h3 className="text-sm font-semibold text-ink mb-4 flex items-center gap-2">
            <Lock className="w-4 h-4" />
            Change Password
          </h3>

          {/* Current Password */}
          <div className={cls.formGroup}>
            <label htmlFor="currentPassword" className={cls.label}>
              Current Password
            </label>
            <div className="relative">
              <input
                id="currentPassword"
                type={showPasswords.current ? 'text' : 'password'}
                value={formData.currentPassword}
                onChange={(e) => setFormData({ ...formData, currentPassword: e.target.value })}
                className={cn(cls.input, 'pr-12', errors.currentPassword && cls.inputError)}
                placeholder="Enter current password"
              />
              <button
                type="button"
                onClick={() => setShowPasswords({ ...showPasswords, current: !showPasswords.current })}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
              >
                {showPasswords.current ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.currentPassword && <p className={cls.errorText}>{errors.currentPassword}</p>}
          </div>

          {/* New Password */}
          <div className={cls.formGroup}>
            <label htmlFor="newPassword" className={cls.label}>
              New Password
            </label>
            <div className="relative">
              <input
                id="newPassword"
                type={showPasswords.new ? 'text' : 'password'}
                value={formData.newPassword}
                onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })}
                className={cn(cls.input, 'pr-12', errors.newPassword && cls.inputError)}
                placeholder="Enter new password"
              />
              <button
                type="button"
                onClick={() => setShowPasswords({ ...showPasswords, new: !showPasswords.new })}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
              >
                {showPasswords.new ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {/* Password strength meter */}
            {formData.newPassword && (
              <>
                <div className={cls.passwordStrength}>
                  {[1, 2, 3, 4].map((level) => (
                    <div
                      key={level}
                      className={cn(
                        cls.passwordStrengthBar,
                        level <= passwordStrength ? strengthColors[passwordStrength] : cls.passwordStrengthEmpty
                      )}
                    />
                  ))}
                </div>
                <p className="text-xs text-ink-muted mt-1">
                  Strength: <span className={strengthColors[passwordStrength]}>{strengthLabels[passwordStrength]}</span>
                </p>
              </>
            )}
            {errors.newPassword && <p className={cls.errorText}>{errors.newPassword}</p>}
          </div>

          {/* Confirm Password */}
          <div className={cls.formGroup}>
            <label htmlFor="confirmPassword" className={cls.label}>
              Confirm New Password
            </label>
            <div className="relative">
              <input
                id="confirmPassword"
                type={showPasswords.confirm ? 'text' : 'password'}
                value={formData.confirmPassword}
                onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                className={cn(cls.input, 'pr-12', errors.confirmPassword && cls.inputError)}
                placeholder="Confirm new password"
              />
              <button
                type="button"
                onClick={() => setShowPasswords({ ...showPasswords, confirm: !showPasswords.confirm })}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
              >
                {showPasswords.confirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.confirmPassword && <p className={cls.errorText}>{errors.confirmPassword}</p>}
          </div>

          {/* Submit error */}
          {errors.submit && <p className={cn(cls.errorText, 'mt-4')}>{errors.submit}</p>}

          <div className={cls.btnGroup}>
            <button
              type="submit"
              disabled={changePasswordMutation.isPending}
              className={cls.primaryBtn}
            >
              {changePasswordMutation.isPending ? 'Changing...' : 'Change Password'}
            </button>
          </div>
        </form>

        {/* Sign out all sessions */}
        <div className="mt-8 pt-6 border-t border-surface-border">
          <h3 className="text-sm font-semibold text-ink mb-2 flex items-center gap-2">
            <Shield className="w-4 h-4" />
            Session Security
          </h3>
          <p className={cls.helpText}>Sign out of all other browser sessions on all devices.</p>
          <button
            onClick={handleSignOutAll}
            className={cn(cls.dangerBtn, 'mt-4')}
          >
            Sign out all other sessions
          </button>
        </div>
      </div>
    </div>
  );
}

export default SecuritySection;
