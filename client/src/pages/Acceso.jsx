import { useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useApp, useSesion } from '../contexto.js';
import { pedir } from '../services/api.js';

const INICIO_POR_ROL = { admin: '/admin', moderador: '/moderacion', institucion: '/cuenta' };

/** Inicio de sesión del personal y solicitud de cuenta de institución (F1.16, F1.24). */
export function Acceso() {
  const { usuario, iniciar } = useSesion();
  const { directorio } = useApp();
  const { state } = useLocation();
  const [modo, setModo] = useState('entrar');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [establecimientoId, setEstablecimientoId] = useState('');
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [solicitada, setSolicitada] = useState(false);

  const establecimientos = useMemo(
    () => [...directorio.indice.todos()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    [directorio.indice],
  );

  if (usuario)
    return <Navigate to={state?.destino ?? INICIO_POR_ROL[usuario.rol] ?? '/'} replace />;

  async function enviar(evento) {
    evento.preventDefault();
    setError(null);
    if (modo === 'registro' && password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (modo === 'registro' && !establecimientoId) {
      setError('Elige el establecimiento del que eres responsable.');
      return;
    }
    setEnviando(true);
    try {
      if (modo === 'entrar') await iniciar(email, password);
      else {
        await pedir('/auth/registro', {
          metodo: 'POST',
          cuerpo: { email, password, establecimientoId: Number(establecimientoId) },
        });
        setSolicitada(true);
      }
    } catch (fallo) {
      setError(fallo.status === 429 ? 'Demasiados intentos. Espera unos minutos.' : fallo.message);
    } finally {
      setEnviando(false);
    }
  }

  if (solicitada) {
    return (
      <main className="ficha">
        <h1>Solicitud enviada</h1>
        <p className="aviso-exito" role="status">
          Recibimos tu solicitud. Podrás entrar cuando un administrador apruebe la cuenta.
        </p>
      </main>
    );
  }

  return (
    <main className="ficha">
      <h1>{modo === 'entrar' ? 'Entrar' : 'Solicitar cuenta de institución'}</h1>
      <p className="secundario">
        {modo === 'entrar'
          ? 'Para instituciones, moderadores y administradores. Consultar el directorio no requiere cuenta.'
          : 'Para responsables de un establecimiento. Un administrador revisará la solicitud.'}
      </p>
      <form className="formulario" onSubmit={enviar}>
        <div className="campo">
          <label htmlFor="acceso-email">Correo electrónico</label>
          <input
            id="acceso-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="acceso-password">Contraseña</label>
          <input
            id="acceso-password"
            type="password"
            autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
            required
            maxLength={72}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {modo === 'registro' && <p className="ayuda">Mínimo 8 caracteres.</p>}
        </div>
        {modo === 'registro' && (
          <div className="campo">
            <label htmlFor="acceso-establecimiento">Establecimiento</label>
            <select
              id="acceso-establecimiento"
              value={establecimientoId}
              onChange={(e) => setEstablecimientoId(e.target.value)}
            >
              <option value="">Elige un establecimiento</option>
              {establecimientos.map((est) => (
                <option key={est.id} value={est.id}>
                  {est.nombre}
                </option>
              ))}
            </select>
          </div>
        )}
        {error && (
          <p className="error-campo" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="boton boton-principal" disabled={enviando}>
          {modo === 'entrar' ? 'Entrar' : 'Enviar solicitud'}
        </button>
      </form>
      <button
        type="button"
        className="enlace"
        onClick={() => {
          setModo(modo === 'entrar' ? 'registro' : 'entrar');
          setError(null);
        }}
      >
        {modo === 'entrar' ? 'Solicitar una cuenta de institución' : 'Ya tengo cuenta'}
      </button>
    </main>
  );
}
