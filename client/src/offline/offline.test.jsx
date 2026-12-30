import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App.jsx';
import { guardarDirectorio, leerDirectorio } from './almacen.js';

vi.mock('../components/Mapa.jsx', () => ({ default: () => <div data-testid="mapa" /> }));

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
  fechaVerificacion: new Date().toISOString(),
  fuente: 'osm',
  nivelConfianza: 'media',
  activo: true,
};
const FARMACIA = { ...EST, id: 3, nombre: 'Farmacia Demo', tipo: 'farmacia', servicios: [] };

const respuesta = (datos) =>
  Promise.resolve({ ok: true, status: 200, json: async () => ({ total: datos.length, datos }) });
const sinRed = () => Promise.reject(new TypeError('Failed to fetch'));

const montar = (ruta = '/') =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
    </MemoryRouter>,
  );

beforeEach(async () => {
  indexedDB.deleteDatabase('tachira-emergencia');
  localStorage.clear();
  Object.defineProperty(navigator, 'geolocation', { value: undefined, configurable: true });
});
afterEach(() => vi.unstubAllGlobals());

describe('almacén local', () => {
  it('devuelve null si no hay copia', async () => {
    expect(await leerDirectorio()).toBeNull();
  });

  it('guarda y lee el directorio con su fecha de sincronización', async () => {
    const fecha = await guardarDirectorio([EST], new Date('2026-05-01T12:00:00Z'));
    expect(fecha).toBe('2026-05-01T12:00:00.000Z');
    expect(await leerDirectorio()).toEqual({ establecimientos: [EST], sincronizadoEn: fecha });
  });

  it('no falla si el navegador no ofrece IndexedDB', async () => {
    vi.stubGlobal('indexedDB', undefined);
    expect(await guardarDirectorio([EST])).toBeNull();
    expect(await leerDirectorio()).toBeNull();
  });
});

describe('modo sin conexión', () => {
  it('guarda el directorio al descargarlo y muestra la fecha de sincronización', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => respuesta([EST])),
    );
    montar();
    expect(await screen.findByText(/Última sincronización:/)).toBeInTheDocument();
    expect((await leerDirectorio()).establecimientos).toEqual([EST]);
  });

  it('sin red usa la copia guardada, avisa y permite buscar', async () => {
    await guardarDirectorio([EST, FARMACIA], new Date('2026-05-01T12:00:00Z'));
    vi.stubGlobal('fetch', vi.fn(sinRed));
    montar();

    const banner = await screen.findByText(/Sin conexión\./);
    expect(banner.closest('[role=status]')).toHaveTextContent(/1 may\.? 2026/);
    expect(screen.getByText(/2 resultados/)).toBeInTheDocument();

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'farm' } });
    expect(await screen.findByText(/1 resultado,/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Farmacia Demo' })).toBeInTheDocument();
  });

  it('abre una ficha sin red con el estado calculado en el dispositivo', async () => {
    await guardarDirectorio([EST]);
    vi.stubGlobal('fetch', vi.fn(sinRed));
    montar('/establecimientos/2');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Hospital Central' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/24 horas/).length).toBeGreaterThan(0);
  });

  it('avisa si la conexión se pierde con la app abierta', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => respuesta([EST])),
    );
    montar();
    await screen.findByText(/Última sincronización:/);
    fireEvent(window, new Event('offline'));
    expect(await screen.findByText(/Sin conexión\./)).toBeInTheDocument();
    expect(screen.getByText(/1 resultado,/)).toBeInTheDocument();
  });

  it('un reintento fallido no borra lo que hay en pantalla aunque no haya copia', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const fetchSimulado = vi.fn(() => respuesta([EST]));
    vi.stubGlobal('fetch', fetchSimulado);
    montar();
    await screen.findByText(/Última sincronización:/);
    fetchSimulado.mockImplementation(sinRed);
    fireEvent(window, new Event('offline'));
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(fetchSimulado).toHaveBeenCalledTimes(2));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByText(/1 resultado,/)).toBeInTheDocument();
    expect(screen.getByText(/Sin conexión\./)).toBeInTheDocument();
  });

  it('sin red y sin copia muestra el error', async () => {
    vi.stubGlobal('fetch', vi.fn(sinRed));
    montar();
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar el directorio');
    expect(screen.queryByText(/Sin conexión\./)).not.toBeInTheDocument();
  });

  it('vuelve a sincronizar al recuperar la conexión y con «Reintentar»', async () => {
    await guardarDirectorio([EST], new Date('2026-05-01T12:00:00Z'));
    const fetchSimulado = vi.fn(sinRed);
    vi.stubGlobal('fetch', fetchSimulado);
    montar();
    await screen.findByText(/Sin conexión\./);

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(fetchSimulado).toHaveBeenCalledTimes(2));
    // Mientras se reintenta, los datos guardados siguen en pantalla.
    expect(screen.getByText(/1 resultado,/)).toBeInTheDocument();

    fetchSimulado.mockImplementation(() => respuesta([EST, FARMACIA]));
    fireEvent(window, new Event('online'));
    expect(await screen.findByText(/Última sincronización:/)).toBeInTheDocument();
    expect(screen.getByText(/2 resultados/)).toBeInTheDocument();
    expect(screen.queryByText(/Sin conexión\./)).not.toBeInTheDocument();
    expect((await leerDirectorio()).establecimientos).toHaveLength(2);
  });
});
