/**
 * Card Components
 * Reusable card layouts for content display
 */

import React from 'react';
import { motion } from 'framer-motion';

/**
 * Base Card - Premium card layout
 */
interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  hover?: boolean;
  interactive?: boolean;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className = '', hover = false, interactive = false, children, ...props }, ref) => {
    const hoverClass = hover || interactive ? 'hover:border-slate-600 hover:shadow-lg' : '';
    const cursorClass = interactive ? 'cursor-pointer' : '';

    return (
      <div
        ref={ref}
        className={`bg-slate-800 border border-slate-700 rounded-lg transition-all duration-200 ${hoverClass} ${cursorClass} ${className}`}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = 'Card';

/**
 * Card Header
 */
interface CardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export const CardHeader = React.forwardRef<HTMLDivElement, CardHeaderProps>(
  ({ className = '', children, ...props }, ref) => (
    <div ref={ref} className={`px-6 py-4 border-b border-slate-700 ${className}`} {...props}>
      {children}
    </div>
  )
);

CardHeader.displayName = 'CardHeader';

/**
 * Card Body
 */
interface CardBodyProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export const CardBody = React.forwardRef<HTMLDivElement, CardBodyProps>(
  ({ className = '', children, ...props }, ref) => (
    <div ref={ref} className={`px-6 py-4 ${className}`} {...props}>
      {children}
    </div>
  )
);

CardBody.displayName = 'CardBody';

/**
 * Card Footer
 */
interface CardFooterProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export const CardFooter = React.forwardRef<HTMLDivElement, CardFooterProps>(
  ({ className = '', children, ...props }, ref) => (
    <div
      ref={ref}
      className={`px-6 py-4 border-t border-slate-700 bg-slate-900/50 rounded-b-lg ${className}`}
      {...props}
    >
      {children}
    </div>
  )
);

CardFooter.displayName = 'CardFooter';

/**
 * Project Card - Specialized card for projects
 */
interface ProjectCardProps {
  title: string;
  description?: string;
  status: 'draft' | 'running' | 'completed' | 'failed';
  progress?: number;
  tags?: string[];
  onClick?: () => void;
}

const statusColors = {
  draft: { bg: 'bg-slate-500/10', text: 'text-slate-400', dot: 'bg-slate-400' },
  running: { bg: 'bg-blue-500/10', text: 'text-blue-400', dot: 'bg-blue-400' },
  completed: { bg: 'bg-green-500/10', text: 'text-green-400', dot: 'bg-green-400' },
  failed: { bg: 'bg-red-500/10', text: 'text-red-400', dot: 'bg-red-400' },
};

const statusLabels = {
  draft: 'Draft',
  running: 'Running',
  completed: 'Completed',
  failed: 'Failed',
};

export const ProjectCard: React.FC<ProjectCardProps> = ({
  title,
  description,
  status,
  progress,
  tags = [],
  onClick,
}) => {
  const colors = statusColors[status];
  const label = statusLabels[status];

  return (
    <Card
      interactive
      onClick={onClick}
      className="flex flex-col h-full"
    >
      <CardHeader className="flex items-start justify-between">
        <div className="flex-1">
          <h3 className="font-semibold text-slate-50 mb-1">{title}</h3>
          {description && (
            <p className="text-sm text-slate-400 line-clamp-2">{description}</p>
          )}
        </div>
        <div className={`px-3 py-1 rounded-full text-xs font-medium ${colors.bg} ${colors.text} flex items-center gap-1.5`}>
          <span className={`w-2 h-2 rounded-full ${colors.dot}`}></span>
          {label}
        </div>
      </CardHeader>

      {progress !== undefined && (
        <CardBody className="py-2">
          <div className="w-full bg-slate-700 rounded-full h-2 overflow-hidden">
            <div
              className="bg-blue-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
        </CardBody>
      )}

      {tags.length > 0 && (
        <CardBody className="pt-0">
          <div className="flex flex-wrap gap-1">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-block px-2 py-1 text-xs bg-slate-700 text-slate-300 rounded"
              >
                {tag}
              </span>
            ))}
          </div>
        </CardBody>
      )}

      <CardFooter className="mt-auto text-xs text-slate-400">
        Last updated 2 hours ago
      </CardFooter>
    </Card>
  );
};

/**
 * Stat Card - For displaying metrics
 */
interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  change?: {
    value: number;
    type: 'increase' | 'decrease';
  };
  color?: 'blue' | 'green' | 'purple' | 'amber';
}

const colorSchemes = {
  blue: { bg: 'bg-blue-500/10', text: 'text-blue-400', icon: 'bg-blue-500/20' },
  green: { bg: 'bg-green-500/10', text: 'text-green-400', icon: 'bg-green-500/20' },
  purple: { bg: 'bg-purple-500/10', text: 'text-purple-400', icon: 'bg-purple-500/20' },
  amber: { bg: 'bg-amber-500/10', text: 'text-amber-400', icon: 'bg-amber-500/20' },
};

export const StatCard: React.FC<StatCardProps> = ({
  icon,
  label,
  value,
  change,
  color = 'blue',
}) => {
  const scheme = colorSchemes[color];

  return (
    <Card className={`${scheme.bg}`}>
      <CardBody className="flex items-center justify-between">
        <div className="flex-1">
          <p className="text-sm text-slate-400 mb-1">{label}</p>
          <div className="flex items-end gap-2">
            <span className="text-2xl font-bold text-slate-50">{value}</span>
            {change && (
              <span
                className={`text-sm font-medium ${
                  change.type === 'increase' ? 'text-green-400' : 'text-red-400'
                }`}
              >
                {change.type === 'increase' ? '+' : '-'}{change.value}%
              </span>
            )}
          </div>
        </div>
        <div className={`p-3 rounded-lg ${scheme.icon}`}>{icon}</div>
      </CardBody>
    </Card>
  );
};

/**
 * Empty State Card
 */
interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
}) => {
  return (
    <Card className="border-dashed border-2 border-slate-600 bg-slate-800/30">
      <CardBody className="text-center py-12">
        <div className="flex justify-center mb-4 text-slate-500">{icon}</div>
        <h3 className="text-lg font-semibold text-slate-50 mb-2">{title}</h3>
        {description && <p className="text-slate-400 mb-4 text-sm">{description}</p>}
        {action && (
          <button
            onClick={action.onClick}
            className="text-blue-400 hover:text-blue-300 font-medium text-sm transition-colors"
          >
            {action.label}
          </button>
        )}
      </CardBody>
    </Card>
  );
};

