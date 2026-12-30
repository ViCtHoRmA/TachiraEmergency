import { useEffect, useState } from 'react';

/** Hora actual, actualizada cada minuto para que el estado «abierto/cerrado» no envejezca. */
export function useAhora(intervaloMs = 60000) {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), intervaloMs);
    return () => clearInterval(id);
  }, [intervaloMs]);
  return ahora;
}
