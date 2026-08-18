'use client';

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

// Button variants
export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface EnhancedButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingText?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
  rounded?: 'default' | 'full' | 'none';
  children: ReactNode;
}

// Variant styles
const variantStyles: Record<ButtonVariant, string> = {
  primary: cn(
    'bg-gradient-accent text-white',
    'shadow-md shadow-accent/25',
    'hover:shadow-lg hover:shadow-accent/30 hover:brightness-110',
    'active:brightness-95',
    'focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface'
  ),
  secondary: cn(
    'bg-surface-overlay text-ink',
    'border border-surface-border',
    'hover:bg-surface-sunken hover:border-accent/30',
    'active:bg-surface-sunken',
    'focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface'
  ),
  outline: cn(
    'bg-transparent text-accent',
    'border-2 border-accent',
    'hover:bg-accent/10',
    'active:bg-accent/20',
    'focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface'
  ),
  ghost: cn(
    'bg-transparent text-ink-muted',
    'hover:bg-surface-overlay hover:text-ink',
    'active:bg-surface-sunken',
    'focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface'
  ),
  danger: cn(
    'bg-danger text-white',
    'shadow-md shadow-danger/25',
    'hover:shadow-lg hover:shadow-danger/30 hover:brightness-110',
    'active:brightness-95',
    'focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 focus-visible:ring-offset-surface'
  ),
  success: cn(
    'bg-success text-white',
    'shadow-md shadow-success/25',
    'hover:shadow-lg hover:shadow-success/30 hover:brightness-110',
    'active:brightness-95',
    'focus-visible:ring-2 focus-visible:ring-success focus-visible:ring-offset-2 focus-visible:ring-offset-surface'
  ),
};

// Size styles
const sizeStyles: Record<ButtonSize, string> = {
  xs: 'px-2.5 py-1 text-xs gap-1',
  sm: 'px-3 py-1.5 text-sm gap-1.5',
  md: 'px-4 py-2 text-sm gap-2',
  lg: 'px-5 py-2.5 text-base gap-2',
  xl: 'px-6 py-3 text-lg gap-2.5',
};

// Icon sizes
const iconSizes: Record<ButtonSize, string> = {
  xs: 'w-3 h-3',
  sm: 'w-3.5 h-3.5',
  md: 'w-4 h-4',
  lg: 'w-5 h-5',
  xl: 'w-5 h-5',
};

// Rounded styles
const roundedStyles: Record<'default' | 'full' | 'none', string> = {
  default: 'rounded-xl',
  full: 'rounded-full',
  none: 'rounded-none',
};

/**
 * Enhanced Button Component
 * 
 * A professional button component with multiple variants, sizes, loading states,
 * and icon support. Uses the design system tokens for consistent styling.
 * 
 * @example
 * ```tsx
 * <EnhancedButton variant="primary" size="md" leftIcon={<Plus />}>
 *   Create New
 * </EnhancedButton>
 * 
 * <EnhancedButton variant="danger" loading loadingText="Deleting...">
 *   Delete
 * </EnhancedButton>
 * ```
 */
export const EnhancedButton = forwardRef<HTMLButtonElement, EnhancedButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      loadingText,
      leftIcon,
      rightIcon,
      fullWidth = false,
      rounded = 'default',
      disabled,
      className,
      children,
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;
    const iconClassName = iconSizes[size];

    return (
      <button
        ref={ref}
        disabled={isDisabled}
        className={cn(
          // Base styles
          'inline-flex items-center justify-center font-semibold',
          'transition-all duration-200 ease-out-expo',
          'select-none outline-none',
          
          // Variant and size
          variantStyles[variant],
          sizeStyles[size],
          roundedStyles[rounded],
          
          // Full width
          fullWidth && 'w-full',
          
          // Disabled state
          isDisabled && 'opacity-50 cursor-not-allowed pointer-events-none',
          
          // Custom classes
          className
        )}
        {...props}
      >
        {/* Loading spinner */}
        {loading && (
          <Loader2 className={cn(iconClassName, 'animate-spin')} />
        )}
        
        {/* Left icon */}
        {!loading && leftIcon && (
          <span className={cn(iconClassName, 'flex-shrink-0')}>
            {leftIcon}
          </span>
        )}
        
        {/* Content */}
        <span className="truncate">
          {loading && loadingText ? loadingText : children}
        </span>
        
        {/* Right icon */}
        {rightIcon && (
          <span className={cn(iconClassName, 'flex-shrink-0')}>
            {rightIcon}
          </span>
        )}
      </button>
    );
  }
);

EnhancedButton.displayName = 'EnhancedButton';

// Button Group Component
interface ButtonGroupProps {
  children: ReactNode;
  className?: string;
  attached?: boolean;
}

export function ButtonGroup({ children, className, attached = false }: ButtonGroupProps) {
  return (
    <div 
      className={cn(
        'inline-flex',
        attached ? '[&>*:not(:first-child)]:rounded-l-none [&>*:not(:last-child)]:rounded-r-none [&>*:not(:last-child)]:border-r-0' : 'gap-2',
        className
      )}
    >
      {children}
    </div>
  );
}

// Icon Button Component
interface IconButtonProps extends Omit<EnhancedButtonProps, 'children' | 'leftIcon' | 'rightIcon'> {
  icon: ReactNode;
  'aria-label': string;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ icon, size = 'md', className, ...props }, ref) => {
    const sizeClasses: Record<ButtonSize, string> = {
      xs: 'w-6 h-6',
      sm: 'w-8 h-8',
      md: 'w-10 h-10',
      lg: 'w-12 h-12',
      xl: 'w-14 h-14',
    };

    return (
      <EnhancedButton
        ref={ref}
        size={size}
        className={cn(sizeClasses[size], 'p-0', className)}
        {...props}
      >
        {icon}
      </EnhancedButton>
    );
  }
);

IconButton.displayName = 'IconButton';

export default EnhancedButton;
