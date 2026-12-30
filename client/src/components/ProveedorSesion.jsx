import { useCallback, useMemo, useRef, useState } from 'react';
import { ContextoSesion } from '../contexto.js';
import { pedir } from '../services/api.js';

const CLAVE = 'tachira.sesion';

function leerSesion() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE)) ?? null;
  } catch {
    return null;
  }
}

/**
 * Guarda la sesión (usuario y tokens) y ofrece `pedir`, que añade el token de acceso y lo
 * renueva una vez con el de refresco cuando la API responde 401.
 */
export function ProveedorSesion({ children }) {
  const [sesion, setSesion] = useState(leerSesion);
  // Los tokens vigentes se leen de una referencia para que las peticiones en curso usen el último.
  const actual = useRef(sesion);
  const renovando = useRef(null);

  const guardar = useCallback((nueva) => {
    actual.current = nueva;
    setSesion(nueva);
    if (nueva) localStorage.setItem(CLAVE, JSON.stringify(nueva));
    else localStorage.removeItem(CLAVE);
  }, []);

  const iniciar = useCallback(
    async (email, password) => {
      const nueva = await pedir('/auth/login', { metodo: 'POST', cuerpo: { email, password } });
      guardar(nueva);
      return nueva.usuario;
    },
    [guardar],
  );

  const salir = useCallback(() => guardar(null), [guardar]);

  const renovar = useCallback(() => {
    // Varias peticiones que fallan a la vez comparten una sola renovación.
    const origen = actual.current;
    renovando.current ??= pedir('/auth/refresh', {
      metodo: 'POST',
      cuerpo: { refreshToken: origen?.refreshToken },
    })
      .then((nueva) => {
        // Si se cerró o cambió la sesión mientras tanto, la respuesta ya no se guarda.
        if (actual.current !== origen) throw new Error('La sesión se cerró');
        guardar(nueva);
      })
      .finally(() => {
        renovando.current = null;
      });
    return renovando.current;
  }, [guardar]);

  const pedirConSesion = useCallback(
    async (ruta, opciones = {}) => {
      try {
        return await pedir(ruta, { ...opciones, token: actual.current?.accessToken });
      } catch (error) {
        if (error.status !== 401 || !actual.current?.refreshToken) throw error;
        try {
          await renovar();
        } catch (fallo) {
          // Sin conexión no se cierra la sesión: se puede reintentar más tarde.
          if (fallo.status) guardar(null);
          throw fallo.status ? error : fallo;
        }
        return pedir(ruta, { ...opciones, token: actual.current?.accessToken });
      }
    },
    [guardar, renovar],
  );

  const valor = useMemo(
    () => ({ usuario: sesion?.usuario ?? null, iniciar, salir, pedir: pedirConSesion }),
    [sesion, iniciar, salir, pedirConSesion],
  );
  return <ContextoSesion.Provider value={valor}>{children}</ContextoSesion.Provider>;
}
