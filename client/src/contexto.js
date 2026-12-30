import { createContext, useContext } from 'react';

/**
 * Datos que comparten todas las pantallas: el directorio indexado, la ubicación y la hora.
 * @type {import('react').Context<{
 *   directorio: ReturnType<import('./hooks/useDirectorio.js').useDirectorio>,
 *   ubicacion: ReturnType<import('./hooks/useUbicacion.js').useUbicacion>,
 *   ahora: Date,
 * } | null>}
 */
export const ContextoApp = createContext(null);

export const useApp = () => useContext(ContextoApp);
