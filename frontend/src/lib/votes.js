import { ThumbsUp, ThumbsDown, MinusCircle } from 'lucide-react';

// Favor/contra/abstenção sempre com ícone + texto (nunca só cor).
export const OPCOES = {
  favor: { label: 'A favor', Icon: ThumbsUp, tone: 'favor' },
  contra: { label: 'Contra', Icon: ThumbsDown, tone: 'contra' },
  abstencao: { label: 'Abstenção', Icon: MinusCircle, tone: 'abst' },
};

export const STATUS_LABEL = {
  AGUARDANDO: 'Aguardando',
  ABERTA: 'Aberta',
  ENCERRADA: 'Encerrada',
};

// Classificação por competição (1, 2, 2, 4...): empates dividem a posição.
export function rankEntries(entries) {
  const sorted = [...entries].sort((a, b) => b[1] - a[1]);
  let rank = 0;
  let prev = null;
  return sorted.map(([name, count], idx) => {
    if (count !== prev) rank = idx + 1;
    prev = count;
    return { name, count, rank };
  });
}
