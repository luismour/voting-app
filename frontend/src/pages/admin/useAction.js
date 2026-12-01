import { useCallback } from 'react';
import { useToast } from '../../components/Toast';

// Executa uma ação da API; mostra toast de sucesso/erro. Retorna true/false.
export default function useAction() {
  const toast = useToast();
  return useCallback(
    async (fn, okMessage) => {
      try {
        await fn();
        if (okMessage) toast.success(okMessage);
        return true;
      } catch (err) {
        toast.error(err.response?.data?.detail || 'Não foi possível concluir a ação.');
        return false;
      }
    },
    [toast]
  );
}
