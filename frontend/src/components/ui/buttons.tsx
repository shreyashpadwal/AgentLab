/**
 * Button Components
 * Reusable button variants for premium SaaS design
 */

import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed',
  {
    variants: {
      variant: {
        // Primary - Bold, action-focused
        primary:
          'bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800 shadow-md hover:shadow-lg',

        // Secondary - Outlined, less prominent
        secondary:
          'bg-slate-800 text-slate-50 border border-slate-700 hover:bg-slate-700 active:bg-slate-600',

        // Ghost - Minimal, for less important actions
        ghost:
          'text-slate-300 hover:text-slate-50 hover:bg-slate-800/50 active:bg-slate-700/50',

        // Gradient - Premium feel
        gradient:
          'bg-gradient-to-r from-blue-600 to-purple-600 text-white hover:from-blue-700 hover:to-purple-700 shadow-md hover:shadow-lg',

        // Danger - For destructive actions
        danger:
          'bg-red-600/10 text-red-400 border border-red-500/20 hover:bg-red-600/20 hover:text-red-300 active:bg-red-600/30',

        // Success - For positive actions
        success:
          'bg-green-600/10 text-green-400 border border-green-500/20 hover:bg-green-600/20 hover:text-green-300 active:bg-green-600/30',

        // Warning - For cautious actions
        warning:
          'bg-amber-600/10 text-amber-400 border border-amber-500/20 hover:bg-amber-600/20 hover:text-amber-300 active:bg-amber-600/30',
      },
      size: {
        sm: 'px-3 py-1.5 text-sm',
        md: 'px-4 py-2 text-base',
        lg: 'px-6 py-3 text-lg',
        icon: 'p-2',
        "icon-lg": 'p-3',
      },
      fullWidth: {
        true: 'w-full',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
  icon?: React.ReactNode;
  children?: React.ReactNode;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      fullWidth,
      loading = false,
      icon,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={buttonVariants({
          variant,
          size,
          fullWidth,
          className,
        })}
        {...props}
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            {children}
          </>
        ) : (
          <>
            {icon}
            {children}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';

/**
 * Button Group - For related button actions
 */
export interface ButtonGroupProps {
  children: React.ReactNode;
  variant?: 'horizontal' | 'vertical';
  className?: string;
}

export const ButtonGroup = React.forwardRef<HTMLDivElement, ButtonGroupProps>(
  ({ children, variant = 'horizontal', className = '' }, ref) => {
    const baseClass = variant === 'horizontal' ? 'flex gap-2' : 'flex flex-col gap-2';

    return (
      <div ref={ref} className={`${baseClass} ${className}`}>
        {children}
      </div>
    );
  }
);

ButtonGroup.displayName = 'ButtonGroup';

export { Button, buttonVariants };
