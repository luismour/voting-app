import { WifiOff } from 'lucide-react';
import useOnline from '../hooks/useOnline';

export default function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-0 z-[70] flex items-center justify-center gap-2 bg-on-sol px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] text-sm font-semibold text-sol md:bottom-auto md:top-0 md:pb-3 md:pt-[calc(env(safe-area-inset-top)+0.75rem)]"
    >
      <WifiOff size={16} aria-hidden="true" />
      Sem conexão com a internet. Os dados não serão atualizados até a conexão voltar.
    </div>
  );
}
