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

  // `intento` reinicia el seguimiento cuando el usuario pide reintentar.
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!navigator.geolocation) return undefined;
    // Se sigue la posición para que las distancias no queden ancladas al punto inicial.
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => {
        setPosicion({ lat: coords.latitude, lng: coords.longitude });
        setEstado('ok');
      },
      (error) =>
        // Un fallo pasajero no descarta la última posición conocida.
        setEstado((previo) => {
          if (error.code === 1) return 'denegada';
          return previo === 'ok' ? 'ok' : 'no_disponible';
        }),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [intento]);

  const reintentar = useCallback(() => {
    if (!navigator.geolocation) return;
    setEstado('pidiendo');
    setIntento((n) => n + 1);
  }, []);

  const tienePosicion = estado === 'ok' && posicion;
  return {
    origen: tienePosicion ? posicion : CENTRO_SAN_CRISTOBAL,
    esAproximada: !tienePosicion,
    estado,
    reintentar,
  };
}
