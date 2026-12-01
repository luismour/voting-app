import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Button from './Button';

// Usa o <dialog> nativo: foco preso, Esc para fechar e fundo inerte sem JS extra.
export function Dialog({ open, onClose, title, description, children, footer }) {
  const ref = useRef(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      className="m-auto w-full max-w-md rounded-card border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/60 open:animate-pop max-sm:mb-0 max-sm:mt-auto max-sm:max-w-none max-sm:rounded-b-none max-sm:pb-[env(safe-area-inset-bottom)]"
    >
      {open && (
        <div className="p-6">
          <h2 id={titleId} className="font-display text-2xl font-semibold leading-tight">
            {title}
          </h2>
          {description && (
            <p id={descId} className="mt-2 text-ink-soft">
              {description}
            </p>
          )}
          {children && <div className="mt-4">{children}</div>}
          {footer && <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

// const [confirm, confirmDialog] = useConfirm();  if (await confirm({...})) { ... }
export function useConfirm() {
  const [state, setState] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback(
    (opts) =>
      new Promise((resolve) => {
        resolver.current = resolve;
        setState(opts);
      }),
    []
  );

  const settle = (value) => {
    resolver.current?.(value);
    resolver.current = null;
    setState(null);
  };

  const element = (
    <Dialog
      open={!!state}
      onClose={() => settle(false)}
      title={state?.title}
      description={state?.message}
      footer={
        <>
          <Button variant="secondary" autoFocus onClick={() => settle(false)}>
            {state?.cancelLabel || 'Cancelar'}
          </Button>
          <Button variant={state?.destructive === false ? 'primary' : 'danger'} onClick={() => settle(true)}>
            {state?.confirmLabel || 'Confirmar'}
          </Button>
        </>
      }
    />
  );

  return [confirm, element];
}
