import { useId } from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '../lib/cn';

const control =
  'block w-full min-h-12 rounded-control border border-line-strong bg-surface px-3.5 py-2.5 text-base text-ink placeholder:text-ink-soft/70 transition focus:border-brand';

export default function Field({
  label,
  hint,
  error,
  icon: Icon,
  as: Control = 'input',
  mono = false,
  className,
  inputClassName,
  children,
  ...props
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errId = `${id}-err`;
  const describedBy = [error && errId, hint && hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={id} className="flex items-center gap-1.5 text-sm font-semibold text-ink">
        {Icon && <Icon size={15} className="text-ink-soft" aria-hidden="true" />}
        {label}
      </label>
      <Control
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(control, error && 'border-danger', mono && 'font-mono uppercase tracking-[0.3em]', inputClassName)}
        {...props}
      >
        {children}
      </Control>
      {hint && (
        <p id={hintId} className="text-sm text-ink-soft">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} role="alert" className="flex items-center gap-1.5 text-sm font-medium text-contra">
          <AlertCircle size={15} aria-hidden="true" /> {error}
        </p>
      )}
    </div>
  );
}
