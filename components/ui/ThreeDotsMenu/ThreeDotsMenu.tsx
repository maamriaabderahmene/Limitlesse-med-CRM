'use client';

import { useState, useRef, useEffect, useCallback, type ReactNode } from 'react';
import { 
  MoreVertical, 
  Eye, 
  Pencil, 
  UserPlus, 
  ArrowRight, 
  Copy, 
  Trash2,
  type LucideIcon 
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { threeDotsClasses as cls } from './classes';

export interface MenuItem {
  id: string;
  label: string;
  icon?: LucideIcon;
  shortcut?: string;
  variant?: 'default' | 'danger' | 'success' | 'warning' | 'accent';
  disabled?: boolean;
  onClick?: () => void;
}

export interface MenuSection {
  id: string;
  header?: string;
  items: MenuItem[];
}

interface ThreeDotsMenuProps {
  /** Menu sections or flat items */
  sections?: MenuSection[];
  items?: MenuItem[];
  /** Position relative to trigger */
  position?: 'below-right' | 'below-left' | 'above-right' | 'above-left';
  /** Custom trigger button */
  trigger?: ReactNode;
  /** Additional class for the container */
  className?: string;
  /** Called when an item is clicked */
  onItemClick?: (itemId: string) => void;
}

// Preset menu items for common CRUD operations
export const presetItems = {
  view: (onClick?: () => void): MenuItem => ({
    id: 'view',
    label: 'View details',
    icon: Eye,
    onClick,
  }),
  edit: (onClick?: () => void): MenuItem => ({
    id: 'edit',
    label: 'Edit',
    icon: Pencil,
    shortcut: 'E',
    onClick,
  }),
  assign: (onClick?: () => void): MenuItem => ({
    id: 'assign',
    label: 'Assign',
    icon: UserPlus,
    onClick,
  }),
  changeStatus: (onClick?: () => void): MenuItem => ({
    id: 'status',
    label: 'Change status',
    icon: ArrowRight,
    onClick,
  }),
  duplicate: (onClick?: () => void): MenuItem => ({
    id: 'duplicate',
    label: 'Duplicate',
    icon: Copy,
    onClick,
  }),
  delete: (onClick?: () => void): MenuItem => ({
    id: 'delete',
    label: 'Delete',
    icon: Trash2,
    variant: 'danger',
    onClick,
  }),
};

export function ThreeDotsMenu({
  sections,
  items,
  position = 'below-right',
  trigger,
  className,
  onItemClick,
}: ThreeDotsMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close on escape
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen]);

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleItemClick = useCallback((item: MenuItem) => {
    if (item.disabled) return;
    item.onClick?.();
    onItemClick?.(item.id);
    setIsOpen(false);
  }, [onItemClick]);

  const getPositionClasses = () => {
    switch (position) {
      case 'below-left':
        return `${cls.dropdownBelow} right-0`;
      case 'above-right':
        return `${cls.dropdownAbove} left-0`;
      case 'above-left':
        return `${cls.dropdownAbove} right-0`;
      case 'below-right':
      default:
        return `${cls.dropdownBelow} left-0`;
    }
  };

  const getItemVariantClass = (variant?: string) => {
    switch (variant) {
      case 'danger':
        return cls.itemDanger;
      case 'success':
        return cls.itemSuccess;
      case 'warning':
        return cls.itemWarning;
      case 'accent':
        return cls.itemAccent;
      default:
        return '';
    }
  };

  // Convert flat items to sections if needed
  const menuSections: MenuSection[] = sections || (items ? [{ id: 'main', items }] : []);

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      {/* Trigger */}
      {trigger ? (
        <div onClick={() => setIsOpen(!isOpen)}>{trigger}</div>
      ) : (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setIsOpen(!isOpen);
          }}
          className={cn(cls.trigger, isOpen && cls.triggerActive)}
          aria-label="More actions"
          aria-expanded={isOpen}
        >
          <MoreVertical className={cls.triggerIcon} />
        </button>
      )}

      {/* Dropdown */}
      {isOpen && (
        <>
          <div className={cls.backdrop} onClick={() => setIsOpen(false)} />
          <div
            ref={dropdownRef}
            className={cn(cls.dropdown, getPositionClasses())}
            role="menu"
          >
            {menuSections.map((section, sectionIndex) => (
              <div key={section.id}>
                {/* Section divider */}
                {sectionIndex > 0 && <div className={cls.divider} />}
                
                {/* Section header */}
                {section.header && (
                  <div className={cls.sectionHeader}>{section.header}</div>
                )}
                
                {/* Items */}
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleItemClick(item)}
                      disabled={item.disabled}
                      className={cn(
                        cls.item,
                        getItemVariantClass(item.variant),
                        item.disabled && 'opacity-50 cursor-not-allowed'
                      )}
                      role="menuitem"
                    >
                      {Icon && <Icon className={cls.itemIcon} />}
                      <span className={cls.itemLabel}>{item.label}</span>
                      {item.shortcut && (
                        <span className={cls.itemShortcut}>{item.shortcut}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default ThreeDotsMenu;
