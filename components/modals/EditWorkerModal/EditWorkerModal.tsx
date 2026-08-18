'use client';

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { X, User, Loader2 } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { editWorkerClasses as cls } from './classes';
import { IUser, Role } from '@/types';

export interface EditWorkerModalProps {
  isOpen: boolean;
  onClose: () => void;
  worker: IUser | null;
  onSuccess?: (worker: IUser) => void;
}

interface FormData {
  fullName: string;
  email: string;
  username: string;
  role: Role;
  wilayaScope: string[];
  isActive: boolean;
}

const roleOptions: { value: Role; label: string }[] = [
  { value: Role.ADMIN, label: 'Admin' },
  { value: Role.CC, label: 'CC' },
  { value: Role.COMMERCIAL, label: 'Commercial' },
];

export function EditWorkerModal({
  isOpen,
  onClose,
  worker,
  onSuccess,
}: EditWorkerModalProps) {
  const queryClient = useQueryClient();
  const [mounted, setMounted] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    fullName: '',
    email: '',
    username: '',
    role: Role.CC,
    wilayaScope: [],
    isActive: true,
  });
  const [wilayaInput, setWilayaInput] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Handle mount for portal
  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  // Populate form when worker changes
  useEffect(() => {
    if (worker) {
      setFormData({
        fullName: worker.fullName || '',
        email: worker.email || '',
        username: worker.username || '',
        role: worker.role || Role.CC,
        wilayaScope: worker.wilayaScope || [],
        isActive: worker.isActive !== false,
      });
      setErrors({});
    }
  }, [worker]);

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  const updateMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const res = await fetch(`/api/users/${worker?._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: data.fullName,
          email: data.email,
          username: data.username,
          role: data.role,
          wilayaScope: data.wilayaScope,
          isActive: data.isActive,
        }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error?.message || 'Failed to update worker');
      }
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['workers'] });
      onSuccess?.(data.data);
      onClose();
    },
    onError: (error: Error) => {
      setErrors({ submit: error.message });
    },
  });

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      setErrors({});

      // Validation
      const newErrors: Record<string, string> = {};
      if (!formData.fullName.trim()) {
        newErrors.fullName = 'Full name is required';
      }
      if (!formData.email.trim()) {
        newErrors.email = 'Email is required';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
        newErrors.email = 'Invalid email format';
      }
      if (!formData.username.trim()) {
        newErrors.username = 'Username is required';
      }

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        return;
      }

      updateMutation.mutate(formData);
    },
    [formData, updateMutation]
  );

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const addWilaya = () => {
    const code = wilayaInput.trim();
    if (code && !formData.wilayaScope.includes(code)) {
      setFormData((prev) => ({
        ...prev,
        wilayaScope: [...prev.wilayaScope, code],
      }));
    }
    setWilayaInput('');
  };

  const removeWilaya = (code: string) => {
    setFormData((prev) => ({
      ...prev,
      wilayaScope: prev.wilayaScope.filter((w) => w !== code),
    }));
  };

  if (!mounted || !worker) return null;

  return createPortal(
    <div
      className={cn(
        cls.overlay,
        cls.panelTransition,
        isOpen ? cls.overlayVisible : cls.overlayHidden
      )}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className={cn(
          cls.panel,
          cls.panelTransition,
          isOpen ? cls.panelVisible : cls.panelHidden
        )}
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className={cls.header}>
          <div>
            <h2 className={cls.headerTitle}>Edit Worker</h2>
            <p className={cls.headerSubtitle}>ID: {worker.userId}</p>
          </div>
          <button onClick={onClose} className={cls.closeBtn}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className={cls.body}>
          <div className={cls.grid}>
            {/* Full Name */}
            <div className={cls.formGroup}>
              <label htmlFor="fullName" className={cls.label}>
                Full Name <span className={cls.labelRequired}>*</span>
              </label>
              <input
                id="fullName"
                name="fullName"
                type="text"
                value={formData.fullName}
                onChange={handleChange}
                className={cn(cls.input, errors.fullName && cls.inputError)}
                placeholder="Enter full name"
              />
              {errors.fullName && <p className={cls.errorText}>{errors.fullName}</p>}
            </div>

            {/* Username */}
            <div className={cls.formGroup}>
              <label htmlFor="username" className={cls.label}>
                Username <span className={cls.labelRequired}>*</span>
              </label>
              <input
                id="username"
                name="username"
                type="text"
                value={formData.username}
                onChange={handleChange}
                className={cn(cls.input, errors.username && cls.inputError)}
                placeholder="Enter username"
              />
              {errors.username && <p className={cls.errorText}>{errors.username}</p>}
            </div>

            {/* Email */}
            <div className={cn(cls.formGroup, cls.fullWidth)}>
              <label htmlFor="email" className={cls.label}>
                Email <span className={cls.labelRequired}>*</span>
              </label>
              <input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                className={cn(cls.input, errors.email && cls.inputError)}
                placeholder="Enter email address"
              />
              {errors.email && <p className={cls.errorText}>{errors.email}</p>}
            </div>

            {/* Role */}
            <div className={cn(cls.formGroup, cls.fullWidth)}>
              <label className={cls.label}>Role</label>
              <div className={cls.roleGrid}>
                {roleOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, role: option.value }))}
                    className={cn(
                      cls.roleBtn,
                      formData.role === option.value ? cls.roleBtnActive : cls.roleBtnInactive
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Wilaya Scope */}
            <div className={cn(cls.formGroup, cls.fullWidth)}>
              <label htmlFor="wilayaScope" className={cls.label}>
                Wilaya Scope
              </label>
              <div className="flex gap-2">
                <input
                  id="wilayaScope"
                  type="text"
                  value={wilayaInput}
                  onChange={(e) => setWilayaInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addWilaya())}
                  className={cls.input}
                  placeholder="Enter wilaya code and press Enter"
                />
                <button
                  type="button"
                  onClick={addWilaya}
                  className="px-4 py-2 bg-accent text-white rounded-xl hover:bg-accent-hover transition-colors"
                >
                  Add
                </button>
              </div>
              {formData.wilayaScope.length > 0 && (
                <div className={cls.wilayaContainer}>
                  {formData.wilayaScope.map((code) => (
                    <span key={code} className={cls.wilayaChip}>
                      {code}
                      <span onClick={() => removeWilaya(code)} className={cls.wilayaRemove}>
                        ×
                      </span>
                    </span>
                  ))}
                </div>
              )}
              <p className={cls.helpText}>
                Leave empty for access to all wilayas (admin only)
              </p>
            </div>

            {/* Active Status */}
            <div className={cn(cls.formGroup, cls.fullWidth)}>
              <div className={cls.toggleGroup}>
                <span className={cls.toggleLabel}>Account Active</span>
                <button
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, isActive: !prev.isActive }))}
                  className={cn(cls.toggle, formData.isActive && cls.toggleActive)}
                  role="switch"
                  aria-checked={formData.isActive}
                >
                  <span className={cn(cls.toggleKnob, formData.isActive && cls.toggleKnobActive)} />
                </button>
              </div>
              <p className={cls.helpText}>
                Deactivated accounts cannot sign in
              </p>
            </div>
          </div>

          {/* Submit error */}
          {errors.submit && (
            <p className={cn(cls.errorText, 'mt-4')}>{errors.submit}</p>
          )}
        </form>

        {/* Footer */}
        <div className={cls.footer}>
          <div className={cls.footerLeft}>
            <User className="w-4 h-4 inline mr-2" />
            Created: {new Date(worker.createdAt).toLocaleDateString()}
          </div>
          <div className={cls.footerRight}>
            <button type="button" onClick={onClose} className={cls.cancelBtn}>
              Cancel
            </button>
            <button
              type="submit"
              onClick={handleSubmit}
              disabled={updateMutation.isPending}
              className={cls.saveBtn}
            >
              {updateMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 inline mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default EditWorkerModal;
