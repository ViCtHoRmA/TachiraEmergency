import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cerrarPool, consultar } from '../src/db/pool.js';
import { openapi } from '../src/docs/openapi.js';
import { upsertDesdeOsm } from '../src/repositories/establecimientos.js';
import { appDePrueba, sembrarEstablecimientos, sembrarUsuarios, vaciarTablas } from './ayudas.js';

const app = appDePrueba();
const API = '/api/v1';
let est;
let usuarios;

beforeAll(async () => {
  await vaciarTablas();
  est = await sembrarEstablecimientos();
  usuarios = await sembrarUsuarios(app, est.clinica.id);
});
afterAll(cerrarPool);

const como = (rol, peticion) => peticion.set('Authorization', usuarios[rol].bearer);
const editarUsuario = (id, cambios) =>
  como('admin', request(app).patch(`${API}/usuarios/${id}`)).send(cambios);

describe('establecimientos dados de baja', () => {
  it('su historial solo lo ve un administrador', async () => {
    const ruta = `${API}/establecimientos/${est.inactiva.id}/historial`;
    expect((await request(app).get(ruta)).status).toBe(404);
    expect((await como('moderador', request(app).get(ruta))).status).toBe(404);
    expect((await como('admin', request(app).get(ruta))).status).toBe(200);
  });

  it('la documentación permite enviar el token en las rutas públicas que lo aprovechan', () => {
    for (const ruta of [
      '/establecimientos',
      '/establecimientos/{id}',
      '/establecimientos/{id}/historial',
    ]) {
      expect(openapi.paths[ruta].get.security).toEqual([{}, { bearerAuth: [] }]);
    }
  });
});

describe('ediciones de un administrador', () => {
  it('guardar el mismo horario con los días en otro orden no registra un cambio', async () => {
    const ruta = `${API}/establecimientos/${est.clinica.id}`;
    const horario = {
      lun: [{ abre: '08:00', cierra: '12:00' }],
      dom: [{ cierra: '13:00', abre: '09:00' }],
    };
    await como('admin', request(app).patch(ruta)).send({ horario });
    const antes = (await request(app).get(`${ruta}/historial`)).body.datos.length;
    const res = await como('admin', request(app).patch(ruta)).send({ horario });
    expect(res.status).toBe(200);
    expect((await request(app).get(`${ruta}/historial`)).body.datos).toHaveLength(antes);
  });

  it('una corrección pasa a ser dato de campo y la reimportación de OSM no la pisa', async () => {
    const osm = {
      nombre: 'Farmacia OSM',
      tipo: 'farmacia',
      direccion: null,
      lat: 7.76,
      lng: -72.22,
      telefonos: [],
      servicios: [],
      es24h: false,
      horario: null,
      fechaVerificacion: new Date('2026-01-01T00:00:00Z'),
      osmId: 'node/123',
    };
    await upsertDesdeOsm(osm);
    const { rows } = await consultar(`SELECT id FROM establecimientos WHERE osm_id = 'node/123'`);
    const ruta = `${API}/establecimientos/${rows[0].id}`;
    // Guardar sin cambiar nada no lo saca de OSM.
    const igual = await como('admin', request(app).patch(ruta)).send({ nombre: 'Farmacia OSM' });
    expect(igual.body.fuente).toBe('osm');
    expect(await upsertDesdeOsm(osm)).toBe('actualizado');
    const res = await como('admin', request(app).patch(ruta)).send({
      nombre: 'Farmacia Corregida',
    });
    expect(res.body).toMatchObject({ nombre: 'Farmacia Corregida', fuente: 'campo' });
    expect(await upsertDesdeOsm(osm)).toBe('omitido');
    expect((await request(app).get(ruta)).body.nombre).toBe('Farmacia Corregida');
  });

  it('el bbox es exacto: no incluye puntos al norte de una caja ancha', async () => {
    // Los bordes de una caja `geography` son arcos que se curvan hacia el norte.
    const res = await como('admin', request(app).post(`${API}/establecimientos`)).send({
      nombre: 'Fuera Por Poco',
      tipo: 'farmacia',
      lat: 7.9,
      lng: -72.225,
    });
    expect(res.status).toBe(201);
    for (const bbox of ['7.68,-72.3,7.86,-72.15', '7,-100,7.86,-40']) {
      const lista = await request(app).get(`${API}/establecimientos?bbox=${bbox}`);
      expect(
        lista.body.datos.map((e) => e.nombre),
        bbox,
      ).not.toContain('Fuera Por Poco');
    }
    const dentro = await request(app).get(`${API}/establecimientos?bbox=7.68,-72.3,7.91,-72.15`);
    expect(dentro.body.datos.map((e) => e.nombre)).toContain('Fuera Por Poco');
  });
});

describe('cuentas', () => {
  it('cambiar solo la contraseña no toca el vínculo con el establecimiento', async () => {
    const { id } = usuarios.institucion;
    // Simula un cambio de vínculo concurrente: la edición no debe reescribirlo.
    const res = await editarUsuario(id, { password: 'OtraClave1234' });
    expect(res.body.establecimientoId).toBe(est.clinica.id);
    const { rows } = await consultar('SELECT establecimiento_id FROM usuarios WHERE id = $1', [id]);
    expect(rows[0].establecimiento_id).toBe(est.clinica.id);
    const aModerador = await editarUsuario(id, { rol: 'moderador' });
    expect(aModerador.body.establecimientoId).toBeNull();
    const deVuelta = await editarUsuario(id, {
      rol: 'institucion',
      establecimientoId: est.farmacia.id,
    });
    expect(deVuelta.body).toMatchObject({ rol: 'institucion', establecimientoId: est.farmacia.id });
  });

  it('degradar o desactivar una cuenta invalida de inmediato su access token', async () => {
    const cola = () => como('moderador', request(app).get(`${API}/reportes`));
    expect((await cola()).status).toBe(200);

    await editarUsuario(usuarios.moderador.id, {
      rol: 'institucion',
      establecimientoId: est.clinica.id,
    });
    expect((await cola()).status).toBe(403);

    await editarUsuario(usuarios.moderador.id, { rol: 'moderador', activo: false });
    const res = await cola();
    expect(res.status).toBe(401);
    expect(res.body.error.codigo).toBe('NO_AUTENTICADO');
    // También en las rutas públicas que aceptan un token opcional.
    expect((await como('moderador', request(app).get(`${API}/establecimientos`))).status).toBe(401);
  });
});
