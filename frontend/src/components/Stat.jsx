import { cn } from '../lib/cn';

export default function Stat({ label, value, hint, progress, className }) {
  return (
    <div className={cn('min-w-0', className)}>
      <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">{label}</p>
      <p className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-ink">{value}</p>
      {hint && <p className="text-sm text-ink-soft">{hint}</p>}
      {typeof progress === 'number' && (
        <div
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
          className="mt-2 h-2 overflow-hidden rounded-full bg-sunken"
        >
          <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${Math.min(100, progress)}%` }} />
        </div>
      )}
    </div>
  );
}
