import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cerrarPool } from '../src/db/pool.js';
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

const comoModerador = (peticion) => peticion.set('Authorization', usuarios.moderador.bearer);
const reportar = (cuerpo) => request(app).post(`${API}/reportes`).send(cuerpo);
const ficha = async (id) =>
  (
    await request(app)
      .get(`${API}/establecimientos/${id}`)
      .set('Authorization', usuarios.admin.bearer)
  ).body;
const resolver = (id, accion, cuerpo = {}) =>
  comoModerador(request(app).post(`${API}/reportes/${id}/${accion}`)).send(cuerpo);

describe('POST /reportes', () => {
  it('acepta un reporte anónimo y lo deja pendiente', async () => {
    const res = await reportar({
      establecimientoId: est.farmacia.id,
      tipo: 'servicio_nuevo',
      datos: { servicio: 'laboratorio' },
      comentario: 'Ahora hacen exámenes',
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ estado: 'pendiente' });
    expect(res.body.id).toBeGreaterThan(0);
  });

  it('valida los datos según el tipo de reporte', async () => {
    const id = est.farmacia.id;
    const invalidos = [
      { establecimientoId: id, tipo: 'servicio_nuevo', datos: { servicio: 'spa' } },
      { establecimientoId: id, tipo: 'servicio_nuevo' },
      { establecimientoId: id, tipo: 'horario_cambiado', datos: { horario: {} } },
      {
        establecimientoId: id,
        tipo: 'horario_cambiado',
        datos: { horario: { lun: [{ abre: '8', cierra: '99:00' }] } },
      },
      { establecimientoId: id, tipo: 'numero_incorrecto', datos: { telefonos: ['abc'] } },
      { establecimientoId: id, tipo: 'cerrado', datos: { activo: true } },
      { establecimientoId: id, tipo: 'disponibilidad_medicamento', datos: { medicamento: 'x' } },
      { establecimientoId: id, tipo: 'otro', datos: {} },
      { tipo: 'cerrado' },
      { establecimientoId: id, tipo: 'cerrado', comentario: 'x'.repeat(501) },
    ];
    for (const cuerpo of invalidos) {
      const res = await reportar(cuerpo);
      expect(res.status, JSON.stringify(cuerpo)).toBe(400);
      expect(res.body.error.codigo).toBe('VALIDACION');
    }
  });

  it('responde 404 si el establecimiento no existe o está dado de baja', async () => {
    expect((await reportar({ establecimientoId: 99999, tipo: 'cerrado' })).status).toBe(404);
    expect((await reportar({ establecimientoId: est.inactiva.id, tipo: 'cerrado' })).status).toBe(
      404,
    );
  });

  it('limita los reportes por IP', async () => {
    const limitada = appDePrueba({ reportes: { ventanaMs: 60000, maximo: 1 } });
    const enviar = () =>
      request(limitada).post(`${API}/reportes`).send({ establecimientoId: 99999, tipo: 'cerrado' });
    expect((await enviar()).status).toBe(404);
    const res = await enviar();
    expect(res.status).toBe(429);
    expect(res.body.error.codigo).toBe('DEMASIADAS_PETICIONES');
  });
});

describe('cola de moderación', () => {
  let ids;

  beforeAll(async () => {
    const cuerpos = [
      {
        establecimientoId: est.clinica.id,
        tipo: 'horario_cambiado',
        datos: { horario: { lun: [{ abre: '22:00', cierra: '06:00' }] } },
      },
      {
        establecimientoId: est.farmacia.id,
        tipo: 'numero_incorrecto',
        datos: { telefonos: ['0276-5550999'] },
      },
      {
        establecimientoId: est.hospital.id,
        tipo: 'servicio_inexistente',
        datos: { servicio: 'pediatria' },
      },
      {
        establecimientoId: est.hospital.id,
        tipo: 'disponibilidad_medicamento',
        datos: { medicamento: 'Losartán', disponible: true },
      },
      { establecimientoId: est.lejana.id, tipo: 'cerrado' },
      { establecimientoId: est.clinica.id, tipo: 'horario_cambiado', datos: { es24h: true } },
    ];
    ids = [];
    for (const cuerpo of cuerpos) ids.push((await reportar(cuerpo)).body.id);
  });

  it('exige sesión de moderador o admin', async () => {
    for (const ruta of ['/reportes', '/reportes/siguiente']) {
      expect((await request(app).get(`${API}${ruta}`)).status).toBe(401);
      const inst = await request(app)
        .get(`${API}${ruta}`)
        .set('Authorization', usuarios.institucion.bearer);
      expect(inst.status).toBe(403);
    }
    for (const accion of ['aprobar', 'rechazar', 'deshacer']) {
      expect((await request(app).post(`${API}/reportes/${ids[0]}/${accion}`)).status).toBe(401);
      const inst = await request(app)
        .post(`${API}/reportes/${ids[0]}/${accion}`)
        .set('Authorization', usuarios.institucion.bearer);
      expect(inst.status).toBe(403);
    }
  });

  it('GET /reportes devuelve los pendientes en orden de llegada (FIFO)', async () => {
    const res = await comoModerador(request(app).get(`${API}/reportes`));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(7);
    const orden = res.body.datos.map((r) => r.id);
    expect(orden).toEqual([...orden].sort((a, b) => a - b));
    expect(res.body.datos[0]).toMatchObject({
      tipo: 'servicio_nuevo',
      establecimientoNombre: 'Farmacia San José',
      reportanteId: null,
    });
    const limitado = await comoModerador(request(app).get(`${API}/reportes?limite=2`));
    expect(limitado.body.datos).toHaveLength(2);
    expect(limitado.body.total).toBe(7);
    expect((await comoModerador(request(app).get(`${API}/reportes?estado=otro`))).status).toBe(400);
  });

  it('GET /reportes/siguiente devuelve el más antiguo', async () => {
    const res = await comoModerador(request(app).get(`${API}/reportes/siguiente`));
    expect(res.status).toBe(200);
    expect(res.body.reporte.tipo).toBe('servicio_nuevo');
  });

  it('aprobar aplica el cambio, la fuente, la fecha y el historial', async () => {
    const res = await resolver(ids[0], 'aprobar', { comentario: 'Confirmado por teléfono' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      estado: 'aprobado',
      moderadorId: usuarios.moderador.id,
      comentarioModeracion: 'Confirmado por teléfono',
    });
    expect(res.body.resueltoEn).toBeTruthy();

    const clinica = await ficha(est.clinica.id);
    expect(clinica).toMatchObject({
      horario: { lun: [{ abre: '22:00', cierra: '06:00' }] },
      es24h: false,
      fuente: 'comunidad',
    });
    expect(Date.now() - new Date(clinica.fechaVerificacion).getTime()).toBeLessThan(60000);

    const historial = await request(app).get(`${API}/establecimientos/${est.clinica.id}/historial`);
    expect(historial.body.datos.map((c) => c.campo).sort()).toEqual([
      'fechaVerificacion',
      'fuente',
      'horario',
    ]);
    expect(historial.body.datos[0].origen).toEqual({
      fuente: 'comunidad',
      reporteId: ids[0],
      usuarioId: usuarios.moderador.id,
    });
  });

  it('aprobar cada tipo de reporte produce el cambio esperado', async () => {
    expect((await resolver(ids[1], 'aprobar')).status).toBe(200);
    expect((await ficha(est.farmacia.id)).telefonos).toEqual(['0276-5550999']);

    expect((await resolver(ids[2], 'aprobar')).status).toBe(200);
    expect((await ficha(est.hospital.id)).servicios).toEqual(['urgencias']);

    // La disponibilidad de un medicamento no modifica el establecimiento.
    const antes = await ficha(est.hospital.id);
    expect((await resolver(ids[3], 'aprobar')).status).toBe(200);
    const despues = await ficha(est.hospital.id);
    expect(despues.actualizadoEn).toBe(antes.actualizadoEn);

    expect((await resolver(ids[4], 'aprobar')).status).toBe(200);
    expect((await request(app).get(`${API}/establecimientos/${est.lejana.id}`)).status).toBe(404);

    expect((await resolver(ids[5], 'aprobar')).status).toBe(200);
    expect(await ficha(est.clinica.id)).toMatchObject({ es24h: true, horario: null });
  });

  it('responde 409 si el reporte ya fue resuelto, 404 si no existe y 400 si el cuerpo no es válido', async () => {
    expect((await resolver(ids[0], 'aprobar')).status).toBe(409);
    expect((await resolver(ids[0], 'rechazar')).status).toBe(409);
    expect((await resolver(99999, 'aprobar')).status).toBe(404);
    expect((await resolver(99999, 'rechazar')).status).toBe(404);
    expect((await resolver(99999, 'deshacer')).status).toBe(404);
    expect((await resolver(ids[0], 'aprobar', { comentario: 5 })).status).toBe(400);
  });

  it('rechazar no toca el establecimiento', async () => {
    const pendiente = (await comoModerador(request(app).get(`${API}/reportes/siguiente`))).body
      .reporte;
    const res = await resolver(pendiente.id, 'rechazar', { comentario: 'Sin evidencia' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ estado: 'rechazado', comentarioModeracion: 'Sin evidencia' });
    expect((await ficha(est.farmacia.id)).servicios).toEqual([]);

    const rechazados = await comoModerador(request(app).get(`${API}/reportes?estado=rechazado`));
    expect(rechazados.body.datos.map((r) => r.id)).toEqual([pendiente.id]);
    expect(
      (await comoModerador(request(app).get(`${API}/reportes/siguiente`))).body.reporte,
    ).toBeNull();

    // Deshacer un rechazo lo devuelve a la cola.
    const deshecho = await resolver(pendiente.id, 'deshacer');
    expect(deshecho.body).toMatchObject({
      estado: 'pendiente',
      moderadorId: null,
      resueltoEn: null,
    });
    expect((await resolver(pendiente.id, 'deshacer')).status).toBe(409);
  });

  it('deshacer una aprobación restaura los valores anteriores', async () => {
    const res = await resolver(ids[1], 'deshacer');
    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('pendiente');
    const farmacia = await ficha(est.farmacia.id);
    expect(farmacia).toMatchObject({ telefonos: ['0276-5550101'], fuente: 'osm' });
    expect(new Date(farmacia.fechaVerificacion).getTime()).toBe(
      new Date(est.farmacia.fechaVerificacion).getTime(),
    );
    const historial = await request(app).get(
      `${API}/establecimientos/${est.farmacia.id}/historial`,
    );
    expect(historial.body.datos).toEqual([]);
  });

  it('no deja deshacer si el establecimiento cambió después', async () => {
    // ids[0] cambió el horario de la clínica y luego ids[5] la marcó como 24 horas.
    const res = await resolver(ids[0], 'deshacer');
    expect(res.status).toBe(409);
    expect((await ficha(est.clinica.id)).es24h).toBe(true);
    // El último cambio sí se puede deshacer, y entonces también el anterior.
    expect((await resolver(ids[5], 'deshacer')).status).toBe(200);
    expect((await resolver(ids[0], 'deshacer')).status).toBe(200);
    expect(await ficha(est.clinica.id)).toMatchObject({
      horario: null,
      es24h: false,
      fuente: 'osm',
    });
  });

  it('deshacer el cierre reactiva el establecimiento', async () => {
    expect((await resolver(ids[4], 'deshacer')).status).toBe(200);
    expect((await request(app).get(`${API}/establecimientos/${est.lejana.id}`)).status).toBe(200);
  });
});
