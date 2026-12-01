import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '../lib/cn';

const tones = {
  error: { cls: 'border-contra/40 bg-contra-soft text-contra', Icon: AlertCircle, role: 'alert' },
  success: { cls: 'border-favor/40 bg-favor-soft text-favor', Icon: CheckCircle2, role: 'status' },
  info: { cls: 'border-info/40 bg-info-soft text-info', Icon: Info, role: 'status' },
};

export default function Alert({ tone = 'error', className, children }) {
  const { cls, Icon, role } = tones[tone];
  return (
    <div role={role} className={cn('flex items-start gap-2.5 rounded-control border p-3 text-sm font-medium', cls, className)}>
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
