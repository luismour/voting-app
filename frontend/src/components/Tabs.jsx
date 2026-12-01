import { useRef } from 'react';
import { cn } from '../lib/cn';

export const tabPanelId = (prefix) => `${prefix}-panel`;
export const tabId = (prefix, key) => `${prefix}-${key}`;

// Desktop: abas no topo (padrão WAI-ARIA, setas/Home/End). Mobile: barra inferior.
export default function Tabs({ items, value, onChange, label, idPrefix = 'tab' }) {
  const refs = useRef({});

  function onKeyDown(e) {
    const i = items.findIndex((t) => t.key === value);
    let next = null;
    if (e.key === 'ArrowRight') next = (i + 1) % items.length;
    else if (e.key === 'ArrowLeft') next = (i - 1 + items.length) % items.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = items.length - 1;
    if (next === null) return;
    e.preventDefault();
    onChange(items[next].key);
    refs.current[items[next].key]?.focus();
  }

  return (
    <>
      <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="hidden gap-1 border-b border-line md:flex">
        {items.map(({ key, label: text, icon: Icon }) => {
          const selected = key === value;
          return (
            <button
              key={key}
              ref={(el) => (refs.current[key] = el)}
              role="tab"
              id={tabId(idPrefix, key)}
              aria-selected={selected}
              aria-controls={tabPanelId(idPrefix)}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(key)}
              className={cn(
                '-mb-px inline-flex min-h-12 items-center gap-2 border-b-[3px] px-4 text-base font-semibold transition',
                selected ? 'border-brand text-brand-text' : 'border-transparent text-ink-soft hover:text-ink'
              )}
            >
              <Icon size={18} aria-hidden="true" />
              {text}
            </button>
          );
        })}
      </div>

      <nav
        aria-label={label}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
          {items.map(({ key, label: text, icon: Icon }) => {
            const selected = key === value;
            return (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => onChange(key)}
                  aria-current={selected ? 'page' : undefined}
                  className={cn(
                    'flex min-h-16 w-full flex-col items-center justify-center gap-1 text-xs font-semibold transition',
                    selected ? 'text-brand-text' : 'text-ink-soft'
                  )}
                >
                  <span className={cn('grid h-7 w-12 place-items-center rounded-full transition', selected && 'bg-favor-soft')}>
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  {text}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
