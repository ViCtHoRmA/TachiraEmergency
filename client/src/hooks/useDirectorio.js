import { IndiceDirectorio } from '@tachira/shared';
import { useCallback, useEffect, useState } from 'react';
import { guardarDirectorio, leerDirectorio } from '../offline/almacen.js';
import { obtenerEstablecimientos } from '../services/api.js';

const INICIAL = {
  indice: new IndiceDirectorio(),
  estado: 'cargando',
  error: null,
  origen: null,
  sincronizadoEn: null,
};

/**
 * Descarga el directorio y lo indexa para buscar y filtrar en el dispositivo. Cada descarga se
 * guarda en IndexedDB; si la red falla, se usa la última copia guardada (F1.22) y `origen` pasa
 * a ser «guardado» para que la interfaz lo avise (F1.23).
 *
 * @returns {{ indice: IndiceDirectorio, estado: 'cargando' | 'listo' | 'error',
 *   error: string | null, origen: 'red' | 'guardado' | null, sincronizadoEn: string | null,
 *   recargar: () => void }}
 */
export function useDirectorio() {
  const [datos, setDatos] = useState(INICIAL);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    const control = new AbortController();
    let vigente = true;

    obtenerEstablecimientos(control.signal)
      .then(async (establecimientos) => {
        const guardado = await guardarDirectorio(establecimientos);
        if (!vigente) return;
        setDatos({
          indice: new IndiceDirectorio(establecimientos),
          estado: 'listo',
          error: null,
          origen: 'red',
          sincronizadoEn: guardado ?? new Date().toISOString(),
        });
      })
      .catch(async (causa) => {
        if (causa?.name === 'AbortError') return;
        const copia = await leerDirectorio();
        if (!vigente) return;
        setDatos((previo) => {
          // Lo que ya está en pantalla se conserva si es igual de reciente o más que la copia
          // (o si no hay copia porque el navegador no dejó guardarla).
          if (
            previo.estado === 'listo' &&
            (!copia || previo.sincronizadoEn >= copia.sincronizadoEn)
          )
            return { ...previo, error: causa.message, origen: 'guardado' };
          if (!copia) return { ...INICIAL, estado: 'error', error: causa.message };
          return {
            indice: new IndiceDirectorio(copia.establecimientos),
            estado: 'listo',
            error: causa.message,
            origen: 'guardado',
            sincronizadoEn: copia.sincronizadoEn,
          };
        });
      });

    return () => {
      vigente = false;
      control.abort();
    };
  }, [intento]);

  // Al recuperar la conexión se vuelve a sincronizar sin que la persona tenga que pedirlo.
  useEffect(() => {
    const sincronizar = () => setIntento((n) => n + 1);
    // Al perderla, lo que hay en pantalla pasa a ser una copia que puede quedar desactualizada.
    const avisar = () => setDatos((d) => (d.estado === 'listo' ? { ...d, origen: 'guardado' } : d));
    window.addEventListener('online', sincronizar);
    window.addEventListener('offline', avisar);
    return () => {
      window.removeEventListener('online', sincronizar);
      window.removeEventListener('offline', avisar);
    };
  }, []);

  const recargar = useCallback(() => {
    // Si ya hay datos en pantalla se conservan mientras llega la nueva descarga.
    setDatos((d) => (d.estado === 'error' ? { ...d, estado: 'cargando' } : d));
    setIntento((n) => n + 1);
  }, []);

  return { ...datos, recargar };
}
