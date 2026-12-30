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

/**
 * Sesión del personal (institución, moderador o admin).
 * @type {import('react').Context<{
 *   usuario: { id: number, email: string, rol: string, establecimientoId: number | null } | null,
 *   iniciar: (email: string, password: string) => Promise<object>,
 *   salir: () => void,
 *   pedir: typeof import('./services/api.js').pedir,
 * } | null>}
 */
export const ContextoSesion = createContext(null);

export const useSesion = () => useContext(ContextoSesion);
