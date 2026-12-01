import { cn } from '../lib/cn';
import Brand from './Brand';

export default function PageShell({ children, width = 'max-w-md', headerRight, subtitle, bottomNav = false }) {
  return (
    <div className="relative isolate min-h-dvh overflow-x-clip bg-canvas pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] text-ink">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md bg-sol px-4 py-2 font-semibold text-on-sol focus:not-sr-only focus:absolute focus:left-3 focus:top-3"
      >
        Pular para o conteúdo
      </a>
      <div aria-hidden="true" className="topo pointer-events-none absolute inset-x-0 top-0 -z-10 h-80" />
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 pt-4 sm:px-6">
        <Brand subtitle={subtitle} />
        {headerRight}
      </header>
      <main id="conteudo" className={cn('mx-auto w-full px-4 pt-6 sm:px-6', bottomNav ? 'pb-28 md:pb-12' : 'pb-12', width)}>
        {children}
      </main>
    </div>
  );
}
