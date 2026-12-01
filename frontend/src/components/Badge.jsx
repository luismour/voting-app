import { cn } from '../lib/cn';

const tones = {
  neutral: 'bg-abst-soft text-abst',
  favor: 'bg-favor-soft text-favor',
  contra: 'bg-contra-soft text-contra',
  info: 'bg-info-soft text-info',
  sol: 'bg-sol text-on-sol',
};

export default function Badge({ tone = 'neutral', icon: Icon, className, children }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold uppercase tracking-wide', tones[tone], className)}>
      {Icon && <Icon size={13} aria-hidden="true" />}
      {children}
    </span>
  );
}
