import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cerrarPool } from '../src/db/pool.js';
import { appDePrueba, sembrarEstablecimientos, sembrarUsuarios, vaciarTablas } from './ayudas.js';

const app = appDePrueba();
const URL = '/api/v1/establecimientos';
let est;
let usuarios;

beforeAll(async () => {
  await vaciarTablas();
  est = await sembrarEstablecimientos();
  usuarios = await sembrarUsuarios(app, est.clinica.id);
});
afterAll(cerrarPool);

const nombres = (res) => res.body.datos.map((e) => e.nombre).sort();

describe('GET /establecimientos', () => {
  it('lista los activos con su estado calculado', async () => {
    const res = await request(app).get(URL);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(5);
    const porNombre = Object.fromEntries(res.body.datos.map((e) => [e.nombre, e.estado.codigo]));
    expect(porNombre).toEqual({
      'Farmacia San José': 'abierto',
      'Hospital Central': '24_horas',
      'Clínica Táchira': 'sin_datos',
      'Farmacia Antigua': 'verificar_horario',
      'Bomberos Lejanos': 'sin_datos',
    });
    expect(res.body.datos[0]).toHaveProperty('lat');
    expect(res.body.datos[0]).not.toHaveProperty('ubicacion');
  });

  it('filtra por tipo (varios) y por servicio (todos los pedidos)', async () => {
    expect(nombres(await request(app).get(`${URL}?tipo=hospital,clinica`))).toEqual([
      'Clínica Táchira',
      'Hospital Central',
    ]);
    expect(nombres(await request(app).get(`${URL}?servicio=urgencias`))).toHaveLength(2);
    expect(nombres(await request(app).get(`${URL}?servicio=urgencias,pediatria`))).toEqual([
      'Hospital Central',
    ]);
  });

  it('filtra «abierto ahora» y «24 horas», sin dar por abierto un dato vencido', async () => {
    expect(nombres(await request(app).get(`${URL}?abierto=true`))).toEqual([
      'Farmacia San José',
      'Hospital Central',
    ]);
    expect(nombres(await request(app).get(`${URL}?es24h=true`))).toEqual([
      'Farmacia Antigua',
      'Hospital Central',
    ]);
    expect(nombres(await request(app).get(`${URL}?es24h=true&abierto=true&tipo=hospital`))).toEqual(
      ['Hospital Central'],
    );
  });

  it('busca por nombre sin distinguir tildes ni mayúsculas', async () => {
    expect(nombres(await request(app).get(`${URL}?q=TACHIRA`))).toEqual(['Clínica Táchira']);
    expect(nombres(await request(app).get(`${URL}?q=${encodeURIComponent('san josé')}`))).toEqual([
      'Farmacia San José',
    ]);
    expect((await request(app).get(`${URL}?q=inexistente`)).body.total).toBe(0);
  });

  it('filtra por bbox y pagina', async () => {
    const res = await request(app).get(`${URL}?bbox=7.68,-72.3,7.86,-72.15`);
    expect(res.body.total).toBe(4);
    expect(nombres(res)).not.toContain('Bomberos Lejanos');
    const pagina = await request(app).get(`${URL}?limite=2&desplazamiento=1`);
    expect(pagina.body.total).toBe(5);
    expect(pagina.body.datos).toHaveLength(2);
  });

  it.each(['tipo=panaderia', 'bbox=1,2,3', 'bbox=7.9,-72,7.6,-71', 'abierto=quizas', 'limite=0'])(
    'responde 400 con %s',
    async (consulta) => {
      const res = await request(app).get(`${URL}?${consulta}`);
      expect(res.status).toBe(400);
      expect(res.body.error.codigo).toBe('VALIDACION');
      expect(res.body.error.detalles.length).toBeGreaterThan(0);
    },
  );

  it('solo un admin puede incluir los inactivos', async () => {
    expect((await request(app).get(`${URL}?incluirInactivos=true`)).status).toBe(403);
    const res = await request(app)
      .get(`${URL}?incluirInactivos=true`)
      .set('Authorization', usuarios.admin.bearer);
    expect(res.body.total).toBe(6);
  });
});

describe('GET /establecimientos/:id', () => {
  it('devuelve la ficha con el estado', async () => {
    const res = await request(app).get(`${URL}/${est.hospital.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      nombre: 'Hospital Central',
      servicios: ['urgencias', 'pediatria'],
      fuente: 'osm',
      estado: { codigo: '24_horas' },
    });
  });

  it('responde 404 si no existe o está dado de baja, y 400 si el id no es válido', async () => {
    expect((await request(app).get(`${URL}/99999`)).status).toBe(404);
    expect((await request(app).get(`${URL}/${est.inactiva.id}`)).status).toBe(404);
    expect((await request(app).get(`${URL}/abc`)).status).toBe(400);
    const admin = await request(app)
      .get(`${URL}/${est.inactiva.id}`)
      .set('Authorization', usuarios.admin.bearer);
    expect(admin.status).toBe(200);
  });
});

describe('administración de establecimientos', () => {
  const nuevo = { nombre: 'Ambulancias Demo', tipo: 'ambulancia', lat: 7.76, lng: -72.22 };
  let creado;

  it('POST exige sesión y rol de admin', async () => {
    expect((await request(app).post(URL).send(nuevo)).status).toBe(401);
    const res = await request(app)
      .post(URL)
      .set('Authorization', usuarios.moderador.bearer)
      .send(nuevo);
    expect(res.status).toBe(403);
    expect(res.body.error.codigo).toBe('PROHIBIDO');
  });

  it('POST crea el establecimiento como dato de campo verificado', async () => {
    const res = await request(app)
      .post(URL)
      .set('Authorization', usuarios.admin.bearer)
      .send(nuevo);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      ...nuevo,
      fuente: 'campo',
      nivelConfianza: 'alta',
      activo: true,
    });
    expect(res.body.estado.codigo).toBe('sin_datos');
    creado = res.body;
  });

  it('POST valida los datos', async () => {
    const invalidos = [
      { ...nuevo, tipo: 'panaderia' },
      { ...nuevo, lat: 120 },
      { ...nuevo, horario: { lun: [{ abre: '25:00', cierra: '26:00' }] } },
      { ...nuevo, campoDesconocido: 1 },
      { nombre: 'Sin coordenadas', tipo: 'farmacia' },
    ];
    for (const cuerpo of invalidos) {
      const res = await request(app)
        .post(URL)
        .set('Authorization', usuarios.admin.bearer)
        .send(cuerpo);
      expect(res.status, JSON.stringify(cuerpo)).toBe(400);
    }
  });

  it('PATCH edita y registra en el historial solo lo que cambió', async () => {
    const horario = { lun: [{ abre: '20:00', cierra: '02:00' }] };
    const res = await request(app)
      .patch(`${URL}/${creado.id}`)
      .set('Authorization', usuarios.admin.bearer)
      .send({ nombre: 'Ambulancias Demo', horario, lat: 7.75, lng: -72.21 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ horario, lat: 7.75, lng: -72.21 });

    const historial = await request(app).get(`${URL}/${creado.id}/historial`);
    expect(historial.status).toBe(200);
    // Del más reciente al más antiguo; el nombre no cambió, así que no aparece.
    expect(historial.body.datos.map((c) => c.campo)).toEqual(['ubicacion', 'horario', 'alta']);
    expect(historial.body.datos[1]).toMatchObject({
      valorAnterior: null,
      valorNuevo: horario,
      origen: { fuente: 'campo', usuarioId: usuarios.admin.id, reporteId: null },
    });
    expect(historial.body.datos[0].valorAnterior).toEqual({ lat: 7.76, lng: -72.22 });
  });

  it('PATCH responde 400, 403 y 404', async () => {
    const admin = usuarios.admin.bearer;
    const ruta = `${URL}/${creado.id}`;
    expect((await request(app).patch(ruta).set('Authorization', admin).send({})).status).toBe(400);
    expect(
      (await request(app).patch(ruta).set('Authorization', admin).send({ lat: 7.7 })).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .patch(ruta)
          .set('Authorization', usuarios.institucion.bearer)
          .send({ nombre: 'Otro' })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .patch(`${URL}/99999`)
          .set('Authorization', admin)
          .send({ nombre: 'Otro' })
      ).status,
    ).toBe(404);
  });

  it('POST /:id/verificar marca fuente campo, confianza alta y fecha de hoy', async () => {
    const res = await request(app)
      .post(`${URL}/${est.vencida.id}/verificar`)
      .set('Authorization', usuarios.admin.bearer);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ fuente: 'campo', nivelConfianza: 'alta' });
    expect(res.body.estado.codigo).toBe('24_horas');
    expect(Date.now() - new Date(res.body.fechaVerificacion).getTime()).toBeLessThan(60000);

    expect((await request(app).post(`${URL}/${est.vencida.id}/verificar`)).status).toBe(401);
    expect(
      (
        await request(app)
          .post(`${URL}/99999/verificar`)
          .set('Authorization', usuarios.admin.bearer)
      ).status,
    ).toBe(404);
  });

  it('DELETE hace una baja lógica', async () => {
    expect((await request(app).delete(`${URL}/${creado.id}`)).status).toBe(401);
    const res = await request(app)
      .delete(`${URL}/${creado.id}`)
      .set('Authorization', usuarios.admin.bearer);
    expect(res.status).toBe(200);
    expect(res.body.activo).toBe(false);
    expect((await request(app).get(`${URL}/${creado.id}`)).status).toBe(404);
    expect(
      (await request(app).delete(`${URL}/99999`).set('Authorization', usuarios.admin.bearer))
        .status,
    ).toBe(404);
  });

  it('GET /:id/historial responde 404 si el establecimiento no existe', async () => {
    expect((await request(app).get(`${URL}/99999/historial`)).status).toBe(404);
  });
});
