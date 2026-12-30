import { useCallback, useEffect, useState } from 'react';

/**
 * Ejecuta una consulta asíncrona al montar y cada vez que cambia `consultar`.
 * @template T
 * @param {() => Promise<T>} consultar función estable (envuelta en `useCallback`)
 * @returns {{ datos: T | null, error: string | null, cargando: boolean, recargar: () => void }}
 */
export function useConsulta(consultar) {
  const [resultado, setResultado] = useState({ datos: null, error: null, origen: null });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    consultar().then(
      (datos) => vigente && setResultado({ datos, error: null, origen: consultar }),
      (error) => vigente && setResultado({ datos: null, error: error.message, origen: consultar }),
    );
    return () => {
      vigente = false;
    };
  }, [consultar, intento]);

  const recargar = useCallback(() => setIntento((n) => n + 1), []);
  return {
    datos: resultado.datos,
    error: resultado.error,
    // Mientras llega la respuesta de una consulta nueva se conservan los datos anteriores.
    cargando: resultado.origen !== consultar,
    recargar,
  };
}
