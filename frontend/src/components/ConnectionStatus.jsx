import { Wifi, WifiOff } from 'lucide-react';
import { cn } from '../lib/cn';

// Indicador discreto: ícone + texto (nunca só cor).
export default function ConnectionStatus({ online }) {
  return (
    <span
      role="status"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
        online ? 'bg-favor-soft text-favor' : 'bg-contra-soft text-contra'
      )}
    >
      {online ? <Wifi size={14} aria-hidden="true" /> : <WifiOff size={14} aria-hidden="true" />}
      {online ? 'Conectado' : 'Reconectando…'}
    </span>
  );
}
