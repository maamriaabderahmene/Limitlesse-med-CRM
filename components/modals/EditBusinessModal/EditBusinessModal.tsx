'use client';

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { X, Building2, Loader2 } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { editBusinessClasses as cls } from './classes';
import { IBusiness, BusinessStatus } from '@/types';

export interface EditBusinessModalProps {
  isOpen: boolean;
  onClose: () => void;
  business: IBusiness | null;
  onSuccess?: (business: IBusiness) => void;
}

interface FormData {
  businessName: string;
  phoneNumber: string;
  wilayaCode: string;
  district: string;
  fullAddress: string;
  categories: string;
  googleRating: string;
  status: BusinessStatus;
}

const statusOptions: { value: BusinessStatus; label: string; color: string }[] = [
  { value: BusinessStatus.UNTREATED, label: 'Untreated', color: 'text-ink-muted' },
  { value: BusinessStatus.IN_PROGRESS, label: 'In Progress', color: 'text-warning' },
  { value: BusinessStatus.TREATED, label: 'Treated', color: 'text-success' },
  { value: BusinessStatus.ARCHIVED, label: 'Archived', color: 'text-ink-faint' },
];

export function EditBusinessModal({
  isOpen,
  onClose,
  business,
  onSuccess,
}: EditBusinessModalProps) {
  const queryClient = useQueryClient();
  const [mounted, setMounted] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    businessName: '',
    phoneNumber: '',
    wilayaCode: '',
    district: '',
    fullAddress: '',
    categories: '',
    googleRating: '',
    status: BusinessStatus.UNTREATED,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Handle mount for portal
  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  // Populate form when business changes
  useEffect(() => {
    if (business) {
      setFormData({
        businessName: business.businessName || '',
        phoneNumber: (business.phoneNumbers as string[])?.[0] || '',
        wilayaCode: business.wilayaCode || '',
        district: business.district || '',
        fullAddress: business.fullAddress || '',
        categories: business.categories?.join(', ') || '',
        googleRating: business.googleRating?.toString() || '',
        status: business.status || BusinessStatus.UNTREATED,
      });
      setErrors({});
    }
  }, [business]);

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
      const res = await fetch(`/api/businesses/${business?._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: data.businessName,
          phoneNumbers: [data.phoneNumber],
          wilayaCode: data.wilayaCode,
          district: data.district,
          fullAddress: data.fullAddress,
          categories: data.categories.split(',').map((c) => c.trim()).filter(Boolean),
          googleRating: data.googleRating ? parseFloat(data.googleRating) : null,
          status: data.status,
        }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error?.message || 'Failed to update business');
      }
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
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
      if (!formData.businessName.trim()) {
        newErrors.businessName = 'Business name is required';
      }
      if (!formData.phoneNumber.trim()) {
        newErrors.phoneNumber = 'Phone number is required';
      }
      if (!formData.wilayaCode.trim()) {
        newErrors.wilayaCode = 'Wilaya is required';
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
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  if (!mounted || !business) return null;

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
            <h2 className={cls.headerTitle}>Edit Business</h2>
            <p className={cls.headerSubtitle}>ID: {business.bizId}</p>
          </div>
          <button onClick={onClose} className={cls.closeBtn}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className={cls.body}>
          <div className={cls.grid}>
            {/* Business Name */}
            <div className={cn(cls.formGroup, cls.fullWidth)}>
              <label htmlFor="businessName" className={cls.label}>
                Business Name <span className={cls.labelRequired}>*</span>
              </label>
              <input
                id="businessName"
                name="businessName"
                type="text"
                value={formData.businessName}
                onChange={handleChange}
                className={cn(cls.input, errors.businessName && cls.inputError)}
                placeholder="Enter business name"
              />
              {errors.businessName && <p className={cls.errorText}>{errors.businessName}</p>}
            </div>

            {/* Phone Number */}
            <div className={cls.formGroup}>
              <label htmlFor="phoneNumber" className={cls.label}>
                Phone Number <span className={cls.labelRequired}>*</span>
              </label>
              <input
                id="phoneNumber"
                name="phoneNumber"
                type="tel"
                value={formData.phoneNumber}
                onChange={handleChange}
                className={cn(cls.input, errors.phoneNumber && cls.inputError)}
                placeholder="+213 XX XXX XXXX"
              />
              {errors.phoneNumber && <p className={cls.errorText}>{errors.phoneNumber}</p>}
            </div>

            {/* Wilaya */}
            <div className={cls.formGroup}>
              <label htmlFor="wilayaCode" className={cls.label}>
                Wilaya <span className={cls.labelRequired}>*</span>
              </label>
              <input
                id="wilayaCode"
                name="wilayaCode"
                type="text"
                value={formData.wilayaCode}
                onChange={handleChange}
                className={cn(cls.input, errors.wilayaCode && cls.inputError)}
                placeholder="e.g., 16"
              />
              {errors.wilayaCode && <p className={cls.errorText}>{errors.wilayaCode}</p>}
            </div>

            {/* District */}
            <div className={cls.formGroup}>
              <label htmlFor="district" className={cls.label}>
                District
              </label>
              <input
                id="district"
                name="district"
                type="text"
                value={formData.district}
                onChange={handleChange}
                className={cls.input}
                placeholder="Enter district"
              />
            </div>

            {/* Full Address */}
            <div className={cn(cls.formGroup, cls.fullWidth)}>
              <label htmlFor="fullAddress" className={cls.label}>
                Full Address
              </label>
              <textarea
                id="fullAddress"
                name="fullAddress"
                value={formData.fullAddress}
                onChange={handleChange}
                className={cls.textarea}
                rows={2}
                placeholder="Enter full address"
              />
            </div>

            {/* Categories */}
            <div className={cls.formGroup}>
              <label htmlFor="categories" className={cls.label}>
                Categories
              </label>
              <input
                id="categories"
                name="categories"
                type="text"
                value={formData.categories}
                onChange={handleChange}
                className={cls.input}
                placeholder="Pharmacy, Clinic (comma-separated)"
              />
              <p className={cls.helpText}>Separate multiple categories with commas</p>
            </div>

            {/* Google Rating */}
            <div className={cls.formGroup}>
              <label htmlFor="googleRating" className={cls.label}>
                Google Rating
              </label>
              <input
                id="googleRating"
                name="googleRating"
                type="number"
                step="0.1"
                min="0"
                max="5"
                value={formData.googleRating}
                onChange={handleChange}
                className={cls.input}
                placeholder="0.0 - 5.0"
              />
            </div>

            {/* Status */}
            <div className={cn(cls.formGroup, cls.fullWidth)}>
              <label className={cls.label}>Status</label>
              <div className={cls.statusGrid}>
                {statusOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, status: option.value }))}
                    className={cn(
                      cls.statusBtn,
                      formData.status === option.value ? cls.statusBtnActive : cls.statusBtnInactive
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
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
            <Building2 className="w-4 h-4 inline mr-2" />
            Last updated: {new Date(business.updatedAt).toLocaleDateString()}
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

export default EditBusinessModal;
