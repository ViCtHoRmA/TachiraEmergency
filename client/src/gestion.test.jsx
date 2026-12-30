import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App.jsx';

vi.mock('./components/Mapa.jsx', () => ({ default: () => <div data-testid="mapa" /> }));

const HOY = new Date().toISOString();
const EST = {
  id: 2,
  nombre: 'Hospital Central',
  tipo: 'hospital',
  lat: 7.768,
  lng: -72.225,
  es24h: true,
  horario: null,
  servicios: ['urgencias'],
  telefonos: ['0276-3400000'],
  fechaVerificacion: HOY,
  fuente: 'osm',
  nivelConfianza: 'media',
  activo: true,
  estado: { verificacion: { texto: 'Verificado hoy' } },
};
const BAJA = { ...EST, id: 9, nombre: 'Farmacia Vieja', tipo: 'farmacia', activo: false };
const ADMIN = {
  id: 1,
  email: 'admin@demo.test',
  rol: 'admin',
  establecimientoId: null,
  activo: true,
};
const REPORTE = {
  id: 7,
  establecimientoId: 2,
  establecimientoNombre: 'Hospital Central',
  tipo: 'numero_incorrecto',
  datos: { telefonos: ['0276-1111111'] },
  comentario: 'Cambió el número',
  estado: 'pendiente',
  comentarioModeracion: null,
  creadoEn: HOY,
  resueltoEn: null,
};

/** Respuestas de la API simulada: «MÉTODO ruta» → función que devuelve [status, cuerpo]. */
let rutas;
let llamadas;

function responder(url, { method = 'GET', body, headers } = {}) {
  const ruta = url.replace(/^.*\/api\/v1/, '');
  const llamada = { metodo: method, ruta, cuerpo: body ? JSON.parse(body) : undefined, headers };
  llamadas.push(llamada);
  const manejador = rutas[`${method} ${ruta}`] ?? rutas[`${method} ${ruta.split('?')[0]}`];
  const [status, cuerpo] = manejador
    ? manejador(llamada)
    : [404, { error: { mensaje: 'No existe' } }];
  return Promise.resolve({ ok: status < 400, status, json: async () => cuerpo });
}

const llamadasA = (clave) => llamadas.filter((l) => `${l.metodo} ${l.ruta}` === clave);

function montar(ruta, sesion) {
  if (sesion) localStorage.setItem('tachira.sesion', JSON.stringify(sesion));
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
    </MemoryRouter>,
  );
}

const sesionDe = (usuario) => ({ usuario, accessToken: 'acceso-1', refreshToken: 'refresco-1' });

beforeEach(() => {
  llamadas = [];
  rutas = {
    'GET /establecimientos': () => [200, { total: 1, datos: [EST] }],
    'GET /establecimientos?incluirInactivos=true': () => [200, { total: 2, datos: [EST, BAJA] }],
  };
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(responder));
  Object.defineProperty(navigator, 'geolocation', { value: undefined, configurable: true });
});
afterEach(() => vi.unstubAllGlobals());

describe('reportar un cambio', () => {
  it('envía el reporte sin cuenta y confirma que queda pendiente', async () => {
    rutas['POST /reportes'] = () => [201, { id: 1, estado: 'pendiente' }];
    montar('/establecimientos/2');
    await screen.findByRole('heading', { level: 1, name: 'Hospital Central' });

    fireEvent.change(screen.getByLabelText('¿Qué cambió?'), {
      target: { value: 'numero_incorrecto' },
    });
    fireEvent.change(screen.getByLabelText(/Teléfonos correctos/), {
      target: { value: '0276-1111111, 0276-2222222' },
    });
    fireEvent.change(screen.getByLabelText(/Comentario/), { target: { value: ' Cambió ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar reporte' }));

    expect(await screen.findByRole('status')).toHaveTextContent('pendiente de revisión');
    const [envio] = llamadasA('POST /reportes');
    expect(envio.cuerpo).toEqual({
      establecimientoId: 2,
      tipo: 'numero_incorrecto',
      datos: { telefonos: ['0276-1111111', '0276-2222222'] },
      comentario: 'Cambió',
    });
    expect(envio.headers.Authorization).toBeUndefined();
  });

  it('valida antes de enviar y arma los datos de cada tipo', async () => {
    rutas['POST /reportes'] = () => [201, { id: 1, estado: 'pendiente' }];
    montar('/establecimientos/2');
    await screen.findByRole('heading', { level: 1, name: 'Hospital Central' });
    const tipo = screen.getByLabelText('¿Qué cambió?');
    const enviar = () => fireEvent.click(screen.getByRole('button', { name: 'Enviar reporte' }));

    fireEvent.change(tipo, { target: { value: 'disponibilidad_medicamento' } });
    enviar();
    expect(screen.getByText('Escribe el nombre del medicamento.')).toBeInTheDocument();

    fireEvent.change(tipo, { target: { value: 'servicio_inexistente' } });
    enviar();
    expect(screen.getByText('Elige un servicio.')).toBeInTheDocument();
    // Solo se puede quitar un servicio que la ficha tiene.
    expect(
      within(screen.getByLabelText('Servicio que ya no ofrece')).getAllByRole('option'),
    ).toHaveLength(2);

    fireEvent.change(tipo, { target: { value: 'horario_cambiado' } });
    fireEvent.click(screen.getByLabelText('Abre las 24 horas'));
    enviar();
    expect(screen.getByText('Indica el horario de al menos un día.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Lunes'), { target: { value: 'mañana' } });
    enviar();
    expect(screen.getByText('Usa el formato 08:00-12:00')).toBeInTheDocument();
    expect(llamadasA('POST /reportes')).toHaveLength(0);

    fireEvent.change(screen.getByLabelText('Lunes'), { target: { value: '8:00-12:00' } });
    enviar();
    await screen.findByRole('status');
    expect(llamadasA('POST /reportes')[0].cuerpo.datos).toEqual({
      horario: { lun: [{ abre: '08:00', cierra: '12:00' }] },
      es24h: false,
    });
  });

  it('permite reportar que ningún teléfono sirve', async () => {
    rutas['POST /reportes'] = () => [201, { id: 1, estado: 'pendiente' }];
    montar('/establecimientos/2');
    await screen.findByRole('heading', { level: 1, name: 'Hospital Central' });
    fireEvent.change(screen.getByLabelText('¿Qué cambió?'), {
      target: { value: 'numero_incorrecto' },
    });
    fireEvent.change(screen.getByLabelText(/Teléfonos correctos/), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar reporte' }));
    await screen.findByRole('status');
    expect(llamadasA('POST /reportes')[0].cuerpo.datos).toEqual({ telefonos: [] });
  });

  it('avisa si el servidor limita los envíos', async () => {
    rutas['POST /reportes'] = () => [429, { error: { mensaje: 'Demasiadas peticiones' } }];
    montar('/establecimientos/2');
    await screen.findByRole('heading', { level: 1, name: 'Hospital Central' });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar reporte' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('muchos reportes seguidos');
  });

  it('muestra el historial al abrirlo', async () => {
    rutas['GET /establecimientos/2/historial'] = () => [
      200,
      {
        datos: [
          {
            id: 1,
            campo: 'telefonos',
            valorAnterior: ['0276-3400000'],
            valorNuevo: ['0276-1111111'],
            origen: { fuente: 'comunidad', reporteId: 7 },
            fecha: HOY,
          },
          {
            id: 2,
            campo: 'ubicacion',
            valorAnterior: { lat: 7.768, lng: -72.225 },
            valorNuevo: { lat: 7.77, lng: -72.22 },
            origen: { fuente: 'campo' },
            fecha: HOY,
          },
        ],
      },
    ];
    montar('/establecimientos/2');
    await screen.findByRole('heading', { level: 1, name: 'Hospital Central' });
    expect(llamadasA('GET /establecimientos/2/historial')).toHaveLength(0);
    const panel = screen.getByText('Historial de cambios').closest('details');
    panel.open = true;
    fireEvent(panel, new Event('toggle'));
    const fila = (await screen.findByText('0276-1111111')).closest('tr');
    expect(fila).toHaveTextContent('Teléfonos');
    expect(fila).toHaveTextContent('reporte n.º 7');
    expect(screen.getByText('7.77, -72.22')).toBeInTheDocument();
  });
});

describe('medicamentos', () => {
  it('busca dónde hay un medicamento', async () => {
    rutas['GET /medicamentos'] = () => [
      200,
      {
        total: 1,
        datos: [
          {
            establecimientoId: 2,
            establecimientoNombre: 'Hospital Central',
            medicamento: 'Losartán 50 mg',
            disponible: true,
            fecha: HOY,
          },
        ],
      },
    ];
    montar('/medicamentos');
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('al menos dos letras');

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: ' losartán ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(await screen.findByText('1 reporte')).toBeInTheDocument();
    expect(llamadasA('GET /medicamentos?q=losart%C3%A1n')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Hospital Central' })).toHaveAttribute(
      'href',
      '/establecimientos/2',
    );
    expect(screen.getByText('Disponible')).toBeInTheDocument();

    // Una consulta inválida no deja a la vista los resultados de la anterior.
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('al menos dos letras');
    expect(screen.queryByRole('link', { name: 'Hospital Central' })).toBeNull();
  });

  it('avisa si no hay reportes o si falla la búsqueda', async () => {
    rutas['GET /medicamentos'] = () => [200, { total: 0, datos: [] }];
    montar('/medicamentos');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'xyz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(await screen.findByText(/No hay reportes de ese medicamento/)).toBeInTheDocument();

    rutas['GET /medicamentos'] = () => [500, { error: { mensaje: 'Error interno' } }];
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo buscar. Error interno');
  });
});

describe('acceso', () => {
  it('inicia sesión, lleva al panel del rol y permite salir', async () => {
    rutas['POST /auth/login'] = () => [200, sesionDe(ADMIN)];
    rutas['GET /usuarios'] = () => [200, { datos: [ADMIN] }];
    montar('/acceso');
    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'admin@demo.test' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'secreto-123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('heading', { name: 'Administración' })).toBeInTheDocument();
    expect(llamadasA('POST /auth/login')[0].cuerpo).toEqual({
      email: 'admin@demo.test',
      password: 'secreto-123',
    });
    expect(screen.getByRole('link', { name: 'Moderación' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Salir' }));
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    expect(localStorage.getItem('tachira.sesion')).toBeNull();
  });

  it('muestra el error de credenciales', async () => {
    rutas['POST /auth/login'] = () => [
      401,
      { error: { mensaje: 'Email o contraseña incorrectos' } },
    ];
    montar('/acceso');
    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'a@b.test' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email o contraseña incorrectos');
  });

  it('una institución solicita su cuenta', async () => {
    rutas['POST /auth/registro'] = () => [201, { usuario: {} }];
    montar('/acceso');
    fireEvent.click(screen.getByRole('button', { name: 'Solicitar una cuenta de institución' }));
    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'resp@hospital.test' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'corta' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }));
    expect(screen.getByRole('alert')).toHaveTextContent('al menos 8 caracteres');

    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'larga-12345' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Elige el establecimiento');

    await screen.findByRole('option', { name: 'Hospital Central' });
    fireEvent.change(screen.getByLabelText('Establecimiento'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }));
    expect(await screen.findByRole('status')).toHaveTextContent('cuando un administrador apruebe');
    expect(llamadasA('POST /auth/registro')[0].cuerpo).toEqual({
      email: 'resp@hospital.test',
      password: 'larga-12345',
      establecimientoId: 2,
    });
  });

  it('protege las secciones según el rol', async () => {
    montar('/admin');
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
  });

  it('una institución ve su establecimiento y no entra a administración', async () => {
    const institucion = {
      ...ADMIN,
      id: 3,
      email: 'i@demo.test',
      rol: 'institucion',
      establecimientoId: 2,
    };
    const { unmount } = montar('/cuenta', sesionDe(institucion));
    expect(await screen.findByRole('link', { name: 'Hospital Central' })).toHaveAttribute(
      'href',
      '/establecimientos/2',
    );
    expect(screen.queryByRole('link', { name: 'Administración' })).not.toBeInTheDocument();
    unmount();
    montar('/admin', sesionDe(institucion));
    expect(screen.getByRole('heading', { name: 'Sin permiso' })).toBeInTheDocument();
  });
});

describe('moderación', () => {
  it('aprueba el primer reporte de la cola con un comentario', async () => {
    const segundo = { ...REPORTE, id: 8, tipo: 'cerrado', datos: {}, comentario: null };
    let cola = [REPORTE, segundo];
    rutas['GET /reportes?estado=pendiente'] = () => [200, { total: cola.length, datos: cola }];
    rutas['POST /reportes/7/aprobar'] = () => {
      cola = [segundo];
      return [200, { ...REPORTE, estado: 'aprobado' }];
    };
    montar('/moderacion', sesionDe({ ...ADMIN, rol: 'moderador' }));

    expect(await screen.findByText(/2 reportes en cola/)).toBeInTheDocument();
    expect(screen.getByText('Teléfonos correctos: 0276-1111111.')).toBeInTheDocument();
    expect(screen.getByText('Dar de baja el establecimiento.')).toBeInTheDocument();
    // Solo el primero de la cola se puede resolver.
    expect(screen.getAllByRole('button', { name: 'Aprobar' })).toHaveLength(1);

    fireEvent.change(screen.getByLabelText(/Comentario/), {
      target: { value: 'Confirmado por teléfono' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Aprobar' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Reporte aprobado');
    const [aprobacion] = llamadasA('POST /reportes/7/aprobar');
    expect(aprobacion.cuerpo).toEqual({ comentario: 'Confirmado por teléfono' });
    expect(aprobacion.headers.Authorization).toBe('Bearer acceso-1');
    expect(await screen.findByText(/1 reporte en cola/)).toBeInTheDocument();
    // El directorio público se vuelve a descargar.
    await waitFor(() => expect(llamadasA('GET /establecimientos')).toHaveLength(2));

    // La resolución queda en la pila de la sesión y se puede deshacer de un toque.
    rutas['POST /reportes/7/deshacer'] = () => {
      cola = [REPORTE, segundo];
      return [200, REPORTE];
    };
    fireEvent.click(screen.getByRole('button', { name: /Deshacer mi última acción.*7/ }));
    expect(await screen.findByRole('status')).toHaveTextContent('Resolución deshecha');
    expect(llamadasA('POST /reportes/7/deshacer')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /Deshacer mi última acción/ })).toBeNull();
  });

  it('deshace una resolución y muestra el conflicto si lo hay', async () => {
    const aprobado = {
      ...REPORTE,
      establecimientoId: 9,
      establecimientoNombre: 'Farmacia Vieja',
      estado: 'aprobado',
      resueltoEn: HOY,
      comentarioModeracion: 'ok',
    };
    rutas['GET /reportes?estado=pendiente'] = () => [200, { total: 0, datos: [] }];
    rutas['GET /reportes?estado=aprobado'] = () => [200, { total: 1, datos: [aprobado] }];
    rutas['POST /reportes/7/deshacer'] = () => [
      409,
      { error: { mensaje: 'El establecimiento cambió después' } },
    ];
    montar('/moderacion', sesionDe({ ...ADMIN, rol: 'moderador' }));
    expect(await screen.findByText('No hay reportes pendientes.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Aprobados' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Deshacer' }));
    expect(screen.getByText(/Farmacia Vieja \(dado de baja\)/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Farmacia Vieja' })).not.toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent('El establecimiento cambió después');
  });

  it('renueva el token vencido una vez y repite la petición', async () => {
    rutas['GET /reportes?estado=pendiente'] = ({ headers }) =>
      headers.Authorization === 'Bearer acceso-2'
        ? [200, { total: 0, datos: [] }]
        : [401, { error: { mensaje: 'Token vencido' } }];
    rutas['POST /auth/refresh'] = () => [
      200,
      { usuario: ADMIN, accessToken: 'acceso-2', refreshToken: 'refresco-2' },
    ];
    montar('/moderacion', sesionDe(ADMIN));
    expect(await screen.findByText('No hay reportes pendientes.')).toBeInTheDocument();
    expect(llamadasA('POST /auth/refresh')[0].cuerpo).toEqual({ refreshToken: 'refresco-1' });
    expect(JSON.parse(localStorage.getItem('tachira.sesion')).accessToken).toBe('acceso-2');
  });

  it('no restaura la sesión si se cierra durante la renovación', async () => {
    let responderRenovacion;
    rutas['GET /reportes?estado=pendiente'] = () => [401, { error: { mensaje: 'Token vencido' } }];
    montar('/moderacion', sesionDe(ADMIN));
    fetch.mockImplementation((url, opciones) =>
      url.endsWith('/auth/refresh')
        ? new Promise((resolver) => (responderRenovacion = resolver))
        : responder(url, opciones),
    );
    await waitFor(() => expect(responderRenovacion).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: 'Salir' }));
    responderRenovacion({
      ok: true,
      status: 200,
      json: async () => ({ usuario: ADMIN, accessToken: 'acceso-2', refreshToken: 'refresco-2' }),
    });
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 20));
    expect(localStorage.getItem('tachira.sesion')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Moderación' })).not.toBeInTheDocument();
  });

  it('si la sesión ya no es válida, vuelve a la pantalla de acceso', async () => {
    rutas['GET /reportes?estado=pendiente'] = () => [401, { error: { mensaje: 'Token vencido' } }];
    rutas['POST /auth/refresh'] = () => [401, { error: { mensaje: 'Sesión vencida' } }];
    montar('/moderacion', sesionDe(ADMIN));
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    expect(localStorage.getItem('tachira.sesion')).toBeNull();
  });
});

describe('administración', () => {
  it('marca como verificado, da de baja y reactiva', async () => {
    rutas['POST /establecimientos/2/verificar'] = () => [200, EST];
    rutas['DELETE /establecimientos/2'] = () => [200, EST];
    rutas['PATCH /establecimientos/9'] = () => [200, BAJA];
    vi.stubGlobal(
      'confirm',
      vi.fn(() => true),
    );
    montar('/admin', sesionDe(ADMIN));

    expect(await screen.findByText('2 de 2 establecimientos')).toBeInTheDocument();
    expect(screen.getByText('Farmacia Vieja (dado de baja)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Marcar como verificado' }));
    expect(await screen.findByRole('status')).toHaveTextContent('marcado como verificado hoy');
    expect(llamadasA('POST /establecimientos/2/verificar')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Dar de baja' }));
    await waitFor(() => expect(llamadasA('DELETE /establecimientos/2')).toHaveLength(1));
    expect(window.confirm).toHaveBeenCalled();

    await waitFor(() => expect(screen.getByRole('button', { name: 'Reactivar' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Reactivar' }));
    await waitFor(() =>
      expect(llamadasA('PATCH /establecimientos/9')[0].cuerpo).toEqual({ activo: true }),
    );

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'vieja' } });
    expect(screen.getByText('1 de 2 establecimientos')).toBeInTheDocument();
  });

  it('crea y edita establecimientos', async () => {
    rutas['POST /establecimientos'] = () => [201, EST];
    rutas['PATCH /establecimientos/2'] = () => [
      400,
      {
        error: {
          mensaje: 'Los datos enviados no son válidos',
          detalles: [{ campo: 'telefonos.0', mensaje: 'Teléfono inválido' }],
        },
      },
    ];
    montar('/admin', sesionDe(ADMIN));
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo establecimiento' }));

    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(screen.getByText('Escribe el nombre.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Farmacia Nueva' } });
    fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'farmacia' } });
    fireEvent.change(screen.getByLabelText('Latitud'), { target: { value: '7.77' } });
    fireEvent.change(screen.getByLabelText('Longitud'), { target: { value: '-72.22' } });
    fireEvent.change(screen.getByLabelText(/Teléfonos/), { target: { value: '0276-5550000' } });
    fireEvent.click(screen.getByLabelText('Pediatría'));
    fireEvent.change(screen.getByLabelText('Martes'), { target: { value: '08:00-12:00' } });
    fireEvent.change(screen.getByLabelText('Lunes'), { target: { value: 'mañana' } });
    fireEvent.click(screen.getByLabelText('Abre las 24 horas'));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(llamadasA('POST /establecimientos')).toHaveLength(1));
    expect(llamadasA('POST /establecimientos')[0].cuerpo).toMatchObject({
      es24h: true,
      horario: null,
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo establecimiento' }));
    llamadas.length = 0;
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Farmacia Nueva' } });
    fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'farmacia' } });
    fireEvent.change(screen.getByLabelText('Latitud'), { target: { value: '7.77' } });
    fireEvent.change(screen.getByLabelText('Longitud'), { target: { value: '-72.22' } });
    fireEvent.change(screen.getByLabelText(/Teléfonos/), { target: { value: '0276-5550000' } });
    fireEvent.click(screen.getByLabelText('Pediatría'));
    fireEvent.change(screen.getByLabelText('Lunes'), { target: { value: '08:00-18:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Se guardó «Farmacia Nueva»');
    expect(llamadasA('POST /establecimientos')[0].cuerpo).toEqual({
      nombre: 'Farmacia Nueva',
      tipo: 'farmacia',
      direccion: null,
      lat: 7.77,
      lng: -72.22,
      telefonos: ['0276-5550000'],
      servicios: ['pediatria'],
      es24h: false,
      horario: { lun: [{ abre: '08:00', cierra: '18:00' }] },
      nivelConfianza: 'media',
    });

    fireEvent.click(screen.getAllByRole('button', { name: 'Editar' })[1]);
    expect(screen.getByLabelText('Nombre')).toHaveValue('Hospital Central');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('No cambiaste ningún dato.');
    fireEvent.change(screen.getByLabelText(/Teléfonos/), { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() =>
      expect(llamadasA('PATCH /establecimientos/2')[0].cuerpo).toEqual({ telefonos: ['abc'] }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Teléfono inválido');
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(await screen.findByText('2 de 2 establecimientos')).toBeInTheDocument();
  });

  it('confirma con el nombre del establecimiento aunque no se haya editado', async () => {
    rutas['PATCH /establecimientos/2'] = () => [200, {}];
    montar('/admin', sesionDe(ADMIN));
    fireEvent.click((await screen.findAllByRole('button', { name: 'Editar' }))[1]);
    fireEvent.change(screen.getByLabelText('Dirección'), { target: { value: 'Calle 5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Se guardó «Hospital Central»');
    expect(llamadasA('PATCH /establecimientos/2')[0].cuerpo).toEqual({ direccion: 'Calle 5' });
  });

  it('aprueba solicitudes de cuenta y crea cuentas', async () => {
    const pendiente = {
      id: 5,
      email: 'resp@hospital.test',
      rol: 'institucion',
      establecimientoId: 2,
      activo: false,
    };
    rutas['GET /usuarios'] = () => [200, { datos: [ADMIN, pendiente] }];
    rutas['PATCH /usuarios/5'] = () => [200, { ...pendiente, activo: true }];
    rutas['POST /usuarios'] = () => [
      409,
      { error: { mensaje: 'Ya existe una cuenta con ese email' } },
    ];
    montar('/admin', sesionDe(ADMIN));
    fireEvent.click(await screen.findByRole('button', { name: 'Cuentas' }));

    const fila = (await screen.findByText('resp@hospital.test')).closest('tr');
    expect(fila).toHaveTextContent('Hospital Central');
    expect(screen.getByText('Tu cuenta')).toBeInTheDocument();
    fireEvent.click(within(fila).getByRole('button', { name: 'Aprobar y activar' }));
    expect(await screen.findByRole('status')).toHaveTextContent('ya puede entrar');
    expect(llamadasA('PATCH /usuarios/5')[0].cuerpo).toEqual({ activo: true });

    fireEvent.click(screen.getByRole('button', { name: 'Nueva cuenta' }));
    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'mod@demo.test' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña inicial'), {
      target: { value: 'larga-12345' },
    });
    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'institucion' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('necesita un establecimiento');
    fireEvent.change(screen.getByLabelText('Establecimiento'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Ya existe una cuenta');
    expect(llamadasA('POST /usuarios')[0].cuerpo).toEqual({
      email: 'mod@demo.test',
      password: 'larga-12345',
      rol: 'institucion',
      establecimientoId: 2,
    });
  });
});
