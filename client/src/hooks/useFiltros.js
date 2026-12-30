import { filtrosAUrl, filtrosDesdeUrl } from '@tachira/shared';
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Filtros del directorio guardados en la URL (F1.3 a F1.6): se pueden compartir y
 * sobreviven a una recarga.
 * @returns {[import('@tachira/shared').Filtros, (cambios: object) => void]}
 */
export function useFiltros() {
  const [parametros, setParametros] = useSearchParams();
  const clave = parametros.toString();
  const filtros = useMemo(() => filtrosDesdeUrl(clave), [clave]);

  const cambiar = useCallback(
    (cambios) => {
      setParametros((actuales) => filtrosAUrl({ ...filtrosDesdeUrl(actuales), ...cambios }), {
        replace: true,
      });
    },
    [setParametros],
  );

  return [filtros, cambiar];
}
