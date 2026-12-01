import { useCallback, useEffect, useRef, useState } from 'react';

// Carrega dados ao montar e, opcionalmente, a cada `every` ms.
export default function useLoader(fn, every) {
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const reload = useCallback(async () => {
    try {
      await fnRef.current();
      setError(null);
    } catch (e) {
      setError(e.response?.data?.detail || 'Não foi possível carregar os dados.');
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    reload();
    if (!every) return undefined;
    const id = setInterval(reload, every);
    return () => clearInterval(id);
  }, [reload, every]);

  return { reload, error, loaded };
}
