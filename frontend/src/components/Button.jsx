import { Loader2 } from 'lucide-react';
import { cn } from '../lib/cn';

const base =
  'inline-flex items-center justify-center gap-2 rounded-control font-semibold leading-tight select-none transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50';

const variants = {
  primary: 'bg-brand text-on-brand hover:bg-brand-hover',
  accent: 'bg-sol text-on-sol hover:brightness-95',
  secondary: 'border border-line-strong bg-surface text-ink hover:bg-sunken',
  danger: 'bg-danger text-on-danger hover:brightness-110',
  'danger-soft': 'border border-line-strong bg-surface text-contra hover:bg-contra-soft',
  ghost: 'text-ink hover:bg-sunken',
};

const sizes = {
  sm: 'min-h-10 px-3 text-sm',
  md: 'min-h-12 px-5 text-base',
  lg: 'min-h-14 px-6 text-lg',
};

export function buttonClasses(variant = 'primary', size = 'md', className) {
  return cn(base, variants[variant], sizes[size], className);
}

export default function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading = false,
  className,
  children,
  type = 'button',
  disabled,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses(variant, size, className)}
      {...props}
    >
      {loading ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : Icon && <Icon size={18} aria-hidden="true" />}
      {children}
    </button>
  );
}
