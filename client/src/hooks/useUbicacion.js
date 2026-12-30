import { CENTRO_SAN_CRISTOBAL } from '@tachira/shared';
import { useCallback, useEffect, useState } from 'react';

/**
 * Ubicación del usuario (F1.8). Solo vive en la memoria del navegador: no se envía al
 * servidor ni se guarda. Si no hay permiso o no está disponible, se usa el centro de
 * San Cristóbal y `esAproximada` es `true` para poder avisar.
 *
 * @returns {{ origen: { lat: number, lng: number }, esAproximada: boolean,
 *   estado: 'pidiendo' | 'ok' | 'denegada' | 'no_disponible', reintentar: () => void }}
 */
export function useUbicacion() {
  const [estado, setEstado] = useState(() =>
    navigator.geolocation ? 'pidiendo' : 'no_disponible',
  );
  const [posicion, setPosicion] = useState(null);

  const solicitar = useCallback(() => {
    navigator.geolocation?.getCurrentPosition(
      ({ coords }) => {
        setPosicion({ lat: coords.latitude, lng: coords.longitude });
        setEstado('ok');
      },
      (error) => setEstado(error.code === 1 ? 'denegada' : 'no_disponible'),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }, []);

  useEffect(solicitar, [solicitar]);

  const reintentar = useCallback(() => {
    if (!navigator.geolocation) return;
    setEstado('pidiendo');
    solicitar();
  }, [solicitar]);

  const tienePosicion = estado === 'ok' && posicion;
  return {
    origen: tienePosicion ? posicion : CENTRO_SAN_CRISTOBAL,
    esAproximada: !tienePosicion,
    estado,
    reintentar,
  };
}
