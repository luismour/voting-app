import { motion } from 'framer-motion';
import { cn } from '../lib/cn';

export function Card({ className, children, animate = true, ...props }) {
  const Tag = animate ? motion.section : 'section';
  const motionProps = animate
    ? { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } }
    : {};
  return (
    <Tag className={cn('rounded-card border border-line bg-surface p-5 sm:p-6', className)} {...motionProps} {...props}>
      {children}
    </Tag>
  );
}

export function CardHeader({ icon: Icon, title, subtitle, action, className }) {
  return (
    <div className={cn('mb-4 flex items-start justify-between gap-3', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {Icon && (
          <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-favor-soft text-favor">
            <Icon size={18} aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="font-display text-xl font-semibold leading-tight text-ink">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-ink-soft">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}
