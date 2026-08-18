'use client';

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { confirmDeleteClasses as cls } from './classes';

export interface ConfirmDeleteModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal should close */
  onClose: () => void;
  /** Callback when delete is confirmed */
  onConfirm: () => void | Promise<void>;
  /** Name/title of the item being deleted */
  itemName: string;
  /** Type of item being deleted (for display) */
  itemType?: string;
  /** Whether delete is in progress */
  isDeleting?: boolean;
  /** Custom warning message */
  warningMessage?: string;
}

export function ConfirmDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  itemName,
  itemType = 'item',
  isDeleting = false,
  warningMessage,
}: ConfirmDeleteModalProps) {
  const [showConfirm, setShowConfirm] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Handle mount for portal
  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  // Reset confirm state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setShowConfirm(false);
    }
  }, [isOpen]);

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isDeleting) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, isDeleting, onClose]);

  // Handle first delete click
  const handleDeleteClick = useCallback(() => {
    setShowConfirm(true);
  }, []);

  // Handle confirm click (second step)
  const handleConfirmClick = useCallback(async () => {
    await onConfirm();
    setShowConfirm(false);
  }, [onConfirm]);

  // Handle overlay click
  const handleOverlayClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget && !isDeleting) {
        onClose();
      }
    },
    [isDeleting, onClose]
  );

  if (!mounted) return null;

  return createPortal(
    <div
      className={cn(
        cls.overlay,
        cls.panelTransition,
        isOpen ? cls.overlayVisible : cls.overlayHidden
      )}
      onClick={handleOverlayClick}
      aria-hidden={!isOpen}
    >
      <div
        className={cn(
          cls.panel,
          cls.panelTransition,
          isOpen ? cls.panelVisible : cls.panelHidden
        )}
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-modal-title"
      >
        {/* Header */}
        <div className={cls.header}>
          <div className={cls.headerIcon}>
            <Trash2 className={cls.headerIconSvg} />
          </div>
          <h2 id="delete-modal-title" className={cls.title}>
            Delete {itemType}?
          </h2>
        </div>

        {/* Body */}
        <div className={cls.body}>
          <p className={cls.description}>
            You are about to delete the following {itemType}:
          </p>
          <div className={cls.itemName}>{itemName}</div>

          {/* Warning */}
          <div className={cls.warning}>
            <AlertTriangle className={cls.warningIcon} />
            <p className={cls.warningText}>
              {warningMessage || `This action cannot be undone. The ${itemType} and all associated data will be permanently deleted.`}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className={cls.footer}>
          <button
            onClick={onClose}
            disabled={isDeleting}
            className={cls.cancelBtn}
          >
            Cancel
          </button>

          {!showConfirm ? (
            <button
              onClick={handleDeleteClick}
              disabled={isDeleting}
              className={cn(cls.deleteBtn, isDeleting && cls.deleteBtnLoading)}
            >
              Delete {itemType}
            </button>
          ) : (
            <button
              onClick={handleConfirmClick}
              disabled={isDeleting}
              className={cn(cls.confirmBtn, isDeleting && cls.deleteBtnLoading)}
            >
              <span className={cls.confirmBtnText}>
                {isDeleting ? (
                  <>
                    <span className={cls.spinner} />
                    Deleting...
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4" />
                    Yes, delete permanently
                  </>
                )}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

export default ConfirmDeleteModal;
