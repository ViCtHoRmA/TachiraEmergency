import { IndiceDirectorio } from '@tachira/shared';
import { useCallback, useEffect, useState } from 'react';
import { obtenerEstablecimientos } from '../services/api.js';

/**
 * Descarga el directorio y lo indexa para buscar y filtrar en el dispositivo.
 * @returns {{ indice: IndiceDirectorio, estado: 'cargando' | 'listo' | 'error',
 *   error: string | null, recargar: () => void }}
 */
export function useDirectorio() {
  const [indice, setIndice] = useState(() => new IndiceDirectorio());
  const [estado, setEstado] = useState('cargando');
  const [error, setError] = useState(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    const control = new AbortController();
    obtenerEstablecimientos(control.signal)
      .then((datos) => {
        setIndice(new IndiceDirectorio(datos));
        setError(null);
        setEstado('listo');
      })
      .catch((causa) => {
        if (causa?.name === 'AbortError') return;
        setError(causa.message);
        setEstado('error');
      });
    return () => control.abort();
  }, [intento]);

  const recargar = useCallback(() => {
    setEstado('cargando');
    setIntento((n) => n + 1);
  }, []);
  return { indice, estado, error, recargar };
}
