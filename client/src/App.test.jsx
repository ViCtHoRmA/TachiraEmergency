import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App.jsx';

// Leaflet necesita un navegador real: en las pruebas el mapa es una lista de botones.
vi.mock('./components/Mapa.jsx', () => ({
  default: ({ establecimientos, seleccionado, onSeleccionar }) => (
    <div data-testid="mapa" data-seleccionado={seleccionado ?? ''}>
      {establecimientos.map((est) => (
        <button key={est.id} type="button" onClick={() => onSeleccionar(est.id)}>
          Marcador {est.nombre}
        </button>
      ))}
    </div>
  ),
}));

const HOY = new Date().toISOString();
const base = {
  servicios: [],
  telefonos: [],
  es24h: false,
  horario: null,
  fechaVerificacion: HOY,
  fuente: 'campo',
};
const DATOS = [
  { ...base, id: 1, nombre: 'Farmacia Lejana', tipo: 'farmacia', lat: 7.79, lng: -72.225 },
  {
    ...base,
    id: 2,
    nombre: 'Hospital Central',
    tipo: 'hospital',
    lat: 7.768,
    lng: -72.225,
    es24h: true,
    servicios: ['urgencias', 'banco_sangre'],
    telefonos: ['0276-3400000'],
    direccion: 'Av. Lucio Oquendo',
  },
  {
    ...base,
    id: 3,
    nombre: 'Clínica Táchira',
    tipo: 'clinica',
    lat: 7.775,
    lng: -72.225,
    es24h: true,
    fechaVerificacion: '2024-01-01T00:00:00Z',
    fuente: 'osm',
  },
  {
    ...base,
    id: 4,
    nombre: 'Bomberos Centro',
    tipo: 'bomberos',
    lat: 7.77,
    lng: -72.225,
    es24h: true,
  },
];

function Ruta() {
  const { pathname, search } = useLocation();
  return <output data-testid="ruta">{pathname + search}</output>;
}

function montar(ruta = '/') {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
      <Ruta />
    </MemoryRouter>,
  );
}

const nombres = () =>
  within(screen.getByRole('region', { name: 'Resultados' }))
    .getAllByRole('heading', { level: 3 })
    .map((h) => h.textContent);

let geolocalizacion;

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ total: DATOS.length, datos: DATOS }),
    })),
  );
  geolocalizacion = {
    watchPosition: vi.fn((_ok, error) => (error({ code: 1 }), 1)),
    clearWatch: vi.fn(),
  };
  Object.defineProperty(navigator, 'geolocation', { value: geolocalizacion, configurable: true });
});
afterEach(() => vi.unstubAllGlobals());

describe('pantalla principal', () => {
  it('muestra el botón del 911 y el aviso de emergencia', async () => {
    montar();
    expect(screen.getByRole('link', { name: /llamar al 911/i })).toHaveAttribute('href', 'tel:911');
    expect(screen.getByRole('note')).toHaveTextContent(
      'Esta app no reemplaza la atención de emergencia',
    );
    await screen.findByText('4 resultados', { exact: false });
  });

  it('lista por distancia desde el centro y avisa si no hay permiso de ubicación', async () => {
    montar();
    await screen.findByText('4 resultados', { exact: false });
    expect(nombres()).toEqual([
      'Hospital Central',
      'Bomberos Centro',
      'Clínica Táchira',
      'Farmacia Lejana',
    ]);
    expect(screen.getByText(/No diste permiso de ubicación/)).toBeInTheDocument();
    expect(screen.getByText(/desde el centro de San Cristóbal/)).toBeInTheDocument();
  });

  it('con permiso, ordena desde la ubicación del usuario y no la envía al servidor', async () => {
    let mover;
    geolocalizacion.watchPosition = vi.fn((ok) => {
      mover = (latitude) => ok({ coords: { latitude, longitude: -72.225 } });
      mover(7.791);
      return 1;
    });
    montar();
    await screen.findByText('4 resultados', { exact: false });
    expect(nombres()[0]).toBe('Farmacia Lejana');
    expect(screen.queryByText(/desde el centro/)).not.toBeInTheDocument();
    // Si el usuario se mueve, el orden se actualiza.
    act(() => mover(7.7681));
    expect(nombres()[0]).toBe('Hospital Central');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(fetch.mock.calls)).not.toMatch(/7\.791|7\.7681/);
  });

  it('los filtros se combinan y se reflejan en la URL', async () => {
    montar();
    await screen.findByText('4 resultados', { exact: false });
    fireEvent.click(screen.getByRole('button', { name: 'Abierto ahora' }));
    // La clínica dice ser 24 horas, pero su dato está vencido.
    expect(nombres()).toEqual(['Hospital Central', 'Bomberos Centro']);
    fireEvent.click(screen.getByRole('button', { name: 'Hospital' }));
    expect(nombres()).toEqual(['Hospital Central']);
    expect(screen.getByRole('button', { name: 'Hospital' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByTestId('ruta')).toHaveTextContent('/?tipo=hospital&abierto=1');

    fireEvent.click(screen.getByRole('button', { name: 'Quitar filtros' }));
    expect(nombres()).toHaveLength(4);
    expect(screen.getByTestId('ruta')).toHaveTextContent(/^\/$/);
  });

  it('lee los filtros de la URL y busca sin distinguir tildes', async () => {
    montar('/?q=tachira&24h=1');
    await screen.findByText('1 resultado', { exact: false });
    expect(nombres()).toEqual(['Clínica Táchira']);
    expect(screen.getByRole('searchbox')).toHaveValue('tachira');
    expect(screen.getByText('Verificar horario')).toBeInTheDocument();

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } });
    expect(screen.getByText(/Ningún establecimiento coincide/)).toBeInTheDocument();
  });

  it('la lista y el mapa comparten la selección', async () => {
    montar();
    await screen.findByText('4 resultados', { exact: false });
    const mapa = await screen.findByTestId('mapa');
    fireEvent.click(within(mapa).getByRole('button', { name: 'Marcador Bomberos Centro' }));
    const tarjeta = screen
      .getByRole('heading', { level: 3, name: 'Bomberos Centro' })
      .closest('li');
    expect(tarjeta).toHaveAttribute('aria-current', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Farmacia Lejana' }));
    expect(mapa).toHaveAttribute('data-seleccionado', '1');
    expect(tarjeta).not.toHaveAttribute('aria-current');
  });

  it('descarga todas las páginas del directorio', async () => {
    fetch
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ total: 4, datos: DATOS.slice(0, 3) }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ total: 4, datos: DATOS.slice(3) }),
      });
    montar();
    await screen.findByText('4 resultados', { exact: false });
    expect(fetch.mock.calls[1][0]).toContain('/establecimientos?desplazamiento=3');
  });

  it('si la descarga falla, lo dice y permite reintentar', async () => {
    fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    montar();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo conectar con el servidor',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await screen.findByText('4 resultados', { exact: false });
  });
});

describe('ficha', () => {
  it('muestra los datos, el estado, la llamada y cómo llegar', async () => {
    montar('/establecimientos/2?tipo=hospital');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Hospital Central' }),
    ).toBeInTheDocument();
    expect(screen.getByText('24 horas')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Llamar al 0276-3400000' })).toHaveAttribute(
      'href',
      'tel:02763400000',
    );
    expect(screen.getByRole('link', { name: 'Cómo llegar' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/dir/?api=1&destination=7.768,-72.225',
    );
    expect(screen.getByRole('link', { name: 'la app de mapas' })).toHaveAttribute(
      'href',
      'geo:7.768,-72.225',
    );
    expect(screen.getByText('Av. Lucio Oquendo')).toBeInTheDocument();
    expect(screen.getByText('Urgencias')).toBeInTheDocument();
    expect(screen.getByText('Banco de sangre')).toBeInTheDocument();
    expect(screen.getByText('Verificado hoy')).toBeInTheDocument();
    expect(screen.getByText('Verificación en campo')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    // Volver conserva los filtros.
    expect(screen.getByRole('link', { name: /Volver al directorio/ })).toHaveAttribute(
      'href',
      '/?tipo=hospital',
    );
  });

  it('avisa cuando los datos están vencidos', async () => {
    montar('/establecimientos/3');
    await screen.findByRole('heading', { level: 1, name: 'Clínica Táchira' });
    expect(screen.getByRole('alert')).toHaveTextContent(
      /se verificaron hace \d+ días.*Llama antes de ir/,
    );
    expect(screen.getByText('Verificar horario')).toBeInTheDocument();
    expect(screen.getByText('OpenStreetMap', { selector: 'dd' })).toBeInTheDocument();
  });

  it('muestra el horario semanal', async () => {
    DATOS[0].horario = {
      lun: [
        { abre: '08:00', cierra: '12:00' },
        { abre: '14:00', cierra: '18:00' },
      ],
    };
    montar('/establecimientos/1');
    await screen.findByRole('heading', { level: 1, name: 'Farmacia Lejana' });
    const fila = screen.getByRole('rowheader', { name: /Lunes/ }).closest('tr');
    expect(fila).toHaveTextContent('08:00 a 12:00 y 14:00 a 18:00');
    expect(screen.getByRole('rowheader', { name: /Domingo/ }).closest('tr')).toHaveTextContent(
      'Cerrado',
    );
    DATOS[0].horario = null;
  });

  it('un turno nocturno aparece también en el día siguiente', async () => {
    DATOS[0].horario = {
      sab: [{ abre: '22:00', cierra: '06:00' }],
      mar: [{ abre: '18:00', cierra: '00:00' }],
    };
    montar('/establecimientos/1');
    await screen.findByRole('heading', { level: 1, name: 'Farmacia Lejana' });
    const fila = (dia) => screen.getByRole('rowheader', { name: dia }).closest('tr');
    expect(fila(/Sábado/)).toHaveTextContent('22:00 a 06:00 del día siguiente');
    expect(fila(/Domingo/)).toHaveTextContent('hasta las 06:00');
    expect(fila(/Lunes/)).toHaveTextContent('Cerrado');
    expect(fila(/Martes/).textContent).toMatch(/18:00 a 00:00$/);
    expect(fila(/Miércoles/)).toHaveTextContent('Cerrado');
    DATOS[0].horario = null;
  });

  it('avisa si el establecimiento no existe', async () => {
    montar('/establecimientos/999');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No encontramos este establecimiento',
    );
  });
});

describe('emergencia', () => {
  it('muestra lo más cercano de cada grupo con su estado y botón de llamada', async () => {
    montar('/emergencia');
    const urgencias = await screen.findByRole('region', { name: 'Urgencias' });
    expect(within(urgencias).getByText('Hospital Central')).toBeInTheDocument();
    expect(within(urgencias).getByText('24 horas')).toBeInTheDocument();
    expect(within(urgencias).getByRole('link', { name: 'Llamar' })).toHaveAttribute(
      'href',
      'tel:02763400000',
    );

    const bomberos = screen.getByRole('region', { name: 'Bomberos' });
    expect(within(bomberos).getByText('Bomberos Centro')).toBeInTheDocument();
    expect(within(bomberos).getByText('Sin teléfono')).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Banco de sangre' })).getByText('Hospital Central'),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /llamar al 911/i }).length).toBeGreaterThan(1);
  });

  it('una ruta desconocida ofrece volver al directorio', async () => {
    montar('/no-existe');
    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument();
    await waitFor(() => expect(fetch).toHaveBeenCalled());
  });
});
