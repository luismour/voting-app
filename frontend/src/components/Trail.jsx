import { Check, Flag, Hourglass, Vote } from 'lucide-react';
import { cn } from '../lib/cn';

const STEPS = [
  { key: 'AGUARDANDO', label: 'Em espera', Icon: Hourglass },
  { key: 'ABERTA', label: 'Votação aberta', Icon: Vote },
  { key: 'ENCERRADA', label: 'Encerrada', Icon: Flag },
];

// "Trilha" da pauta: três marcos reais (aguardando → aberta → encerrada).
export default function Trail({ status, large = false }) {
  const current = Math.max(0, STEPS.findIndex((s) => s.key === status));
  const dot = large ? 'h-14 w-14' : 'h-9 w-9';
  const lineTop = large ? 'top-7' : 'top-[18px]';
  const iconSize = large ? 26 : 18;

  return (
    <ol aria-label="Etapa da pauta" className="grid grid-cols-3">
      {STEPS.map(({ key, label, Icon }, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={key} aria-current={active ? 'step' : undefined} className="relative flex flex-col items-center text-center">
            {i > 0 && (
              <span
                aria-hidden="true"
                className={cn(
                  'absolute left-[-50%] right-[50%] border-t-[3px]',
                  lineTop,
                  i <= current ? 'border-solid border-brand' : 'border-dashed border-line-strong'
                )}
              />
            )}
            <span
              className={cn(
                'relative z-10 grid place-items-center rounded-full border-2',
                dot,
                done && 'border-brand bg-brand text-on-brand',
                active && 'border-sol bg-sol text-on-sol ring-4 ring-sol/30',
                !done && !active && 'border-line-strong bg-surface text-ink-soft'
              )}
            >
              {done ? <Check size={iconSize} aria-hidden="true" /> : <Icon size={iconSize} aria-hidden="true" />}
            </span>
            <span
              className={cn(
                'mt-2 font-semibold leading-tight',
                large ? 'text-[clamp(1rem,1.5vw,2rem)]' : 'text-xs',
                active ? 'text-ink' : 'text-ink-soft'
              )}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
