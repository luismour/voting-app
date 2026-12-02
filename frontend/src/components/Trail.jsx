import { motion } from 'framer-motion';
import { Check, Flag, Hourglass, Vote } from 'lucide-react';
import { cn } from '../lib/cn';

const STEPS = [
  { key: 'AGUARDANDO', label: 'Em espera', Icon: Hourglass },
  { key: 'ABERTA', label: 'Votação aberta', Icon: Vote },
  { key: 'ENCERRADA', label: 'Encerrada', Icon: Flag },
];

const FILL_SECONDS = 0.9;

export default function Trail({ status, large = false }) {
  const current = Math.max(0, STEPS.findIndex((s) => s.key === status));
  const dot = large ? 'h-[clamp(3rem,6.5vh,5rem)] w-[clamp(3rem,6.5vh,5rem)]' : 'h-9 w-9';
  const lineTop = large ? 'top-[clamp(1.5rem,3.25vh,2.5rem)]' : 'top-[18px]';
  const iconSize = large ? 30 : 18;

  return (
    <ol aria-label="Etapa da pauta" className="grid grid-cols-3">
      {STEPS.map(({ key, label, Icon }, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={key} aria-current={active ? 'step' : undefined} className="relative flex flex-col items-center text-center">
            {i > 0 && (
              <span aria-hidden="true" className={cn('absolute left-[-50%] right-[50%] h-[4px] -translate-y-1/2', lineTop)}>
                <span className="absolute inset-0 border-t-[4px] border-dashed border-line-strong" />
                <motion.span
                  className="absolute inset-0 origin-left rounded-full bg-brand"
                  initial={false}
                  animate={{ scaleX: i <= current ? 1 : 0 }}
                  transition={{ duration: FILL_SECONDS, ease: 'easeInOut' }}
                />
              </span>
            )}
            <motion.span
              initial={false}
              animate={{ scale: active ? [1, 1.3, 1] : 1 }}
              transition={{ duration: 0.6, delay: i === 0 ? 0 : FILL_SECONDS - 0.1, ease: 'easeOut' }}
              className={cn(
                'relative z-10 grid place-items-center rounded-full border-[3px] transition-colors duration-300',
                i > 0 && 'delay-[800ms]',
                dot,
                done && 'border-brand bg-brand text-on-brand',
                active && 'border-on-sol bg-sol text-on-sol ring-4 ring-sol/50',
                !done && !active && 'border-line-strong bg-surface text-ink-soft'
              )}
            >
              {done ? <Check size={iconSize} aria-hidden="true" /> : <Icon size={iconSize} aria-hidden="true" />}
            </motion.span>
            <span
              className={cn(
                'mt-2 font-semibold leading-tight transition-colors',
                large ? 'text-[length:min(1.5vw,2.6vh)]' : 'text-xs',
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