import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '../lib/cn';

const ToastContext = createContext(null);

const tones = {
  success: { cls: 'border-favor/50', Icon: CheckCircle2, icon: 'text-favor' },
  error: { cls: 'border-contra/50', Icon: AlertCircle, icon: 'text-contra' },
  info: { cls: 'border-info/50', Icon: Info, icon: 'text-info' },
};

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);

  const remove = useCallback((id) => setItems((l) => l.filter((t) => t.id !== id)), []);
  const push = useCallback(
    (tone, message) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      setItems((l) => [...l, { id, tone, message }]);
      setTimeout(() => remove(id), tone === 'error' ? 7000 : 4500);
    },
    [remove]
  );

  const api = useMemo(
    () => ({
      success: (m) => push('success', m),
      error: (m) => push('error', m),
      info: (m) => push('info', m),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        role="region"
        aria-label="Notificações"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.75rem)] z-[60] flex flex-col items-center gap-2 px-4"
      >
        <AnimatePresence>
          {items.map((t) => {
            const { cls, Icon, icon } = tones[t.tone];
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: -14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className={cn('pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-control border bg-surface p-3.5 shadow-lg', cls)}
              >
                <Icon size={20} className={cn('mt-0.5 shrink-0', icon)} aria-hidden="true" />
                <p className="flex-1 text-sm font-medium text-ink">{t.message}</p>
                <button
                  type="button"
                  onClick={() => remove(t.id)}
                  aria-label="Fechar notificação"
                  className="-m-1 grid h-8 w-8 place-items-center rounded-md text-ink-soft hover:bg-sunken"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
