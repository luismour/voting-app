import { cn } from '../lib/cn';
import { OPCOES } from '../lib/votes';

const tones = {
  favor: 'bg-favor-soft text-favor',
  contra: 'bg-contra-soft text-contra',
  abst: 'bg-abst-soft text-abst',
};

export default function VoteBadge({ opcao, className }) {
  const meta = OPCOES[opcao];
  if (!meta) return <span className={className}>{String(opcao)}</span>;
  const { label, Icon, tone } = meta;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-bold', tones[tone], className)}>
      <Icon size={15} aria-hidden="true" />
      {label}
    </span>
  );
}
