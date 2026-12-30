import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cerrarPool, consultar } from '../src/db/pool.js';
import { appDePrueba, sembrarEstablecimientos, sembrarUsuarios, vaciarTablas } from './ayudas.js';

const app = appDePrueba();
const API = '/api/v1';
let est;
let usuarios;

const buscar = (q) => request(app).get(`${API}/medicamentos`).query({ q });

const moderar = (id, accion) =>
  request(app)
    .post(`${API}/reportes/${id}/${accion}`)
    .set('Authorization', usuarios.moderador.bearer)
    .send({});

async function reportar(establecimientoId, medicamento, disponible, accion = 'aprobar') {
  const { body } = await request(app).post(`${API}/reportes`).send({
    establecimientoId,
    tipo: 'disponibilidad_medicamento',
    datos: { medicamento, disponible },
  });
  if (accion) await moderar(body.id, accion);
  return body.id;
}

beforeAll(async () => {
  await vaciarTablas();
  est = await sembrarEstablecimientos();
  usuarios = await sembrarUsuarios(app, est.clinica.id);
  await reportar(est.farmacia.id, 'Losartán 50 mg', true);
  await reportar(est.vencida.id, 'losartan potásico', false);
  await reportar(est.hospital.id, 'Insulina', true);
  await reportar(est.hospital.id, 'Insulina', false); // el más reciente manda
  // Con y sin tilde es el mismo medicamento: queda el reporte más reciente.
  await reportar(est.clinica.id, 'Amoxicilína', true);
  await reportar(est.clinica.id, 'amoxicilina', false);
  // Aprobar tarde un reporte viejo no lo vuelve el más reciente.
  const viejo = await reportar(est.farmacia.id, 'Metformina', true, null);
  await reportar(est.farmacia.id, 'Metformina', false);
  await moderar(viejo, 'aprobar');
  await reportar(est.clinica.id, 'Losartán', true, 'rechazar');
  await reportar(est.lejana.id, 'Losartán', true, null); // pendiente
});
afterAll(cerrarPool);

describe('GET /medicamentos', () => {
  it('busca por prefijo sin tildes ni mayúsculas, primero donde hay', async () => {
    const res = await buscar('LOSAR');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.datos.map((d) => [d.establecimientoNombre, d.disponible])).toEqual([
      ['Farmacia San José', true],
      ['Farmacia Antigua', false],
    ]);
    expect(res.body.datos[0]).toMatchObject({
      establecimientoId: est.farmacia.id,
      medicamento: 'Losartán 50 mg',
    });
    expect(res.body.datos[0].fecha).toBeTruthy();
  });

  it('con varias palabras exige que todas coincidan', async () => {
    const res = await buscar('losartan pot');
    expect(res.body.datos.map((d) => d.establecimientoNombre)).toEqual(['Farmacia Antigua']);
  });

  it('usa solo el último reporte aprobado de cada establecimiento', async () => {
    const res = await buscar('insu');
    expect(res.body.datos).toHaveLength(1);
    expect(res.body.datos[0].disponible).toBe(false);
  });

  it('trata las variantes con y sin tilde como un mismo medicamento', async () => {
    const res = await buscar('amoxi');
    expect(res.body.datos).toHaveLength(1);
    expect(res.body.datos[0]).toMatchObject({ medicamento: 'amoxicilina', disponible: false });
  });

  it('ordena por la fecha del reporte, no por la de la moderación', async () => {
    const res = await buscar('metformina');
    expect(res.body.datos).toHaveLength(1);
    expect(res.body.datos[0].disponible).toBe(false);
  });

  it('ignora establecimientos dados de baja y devuelve vacío si no hay coincidencias', async () => {
    await consultar('UPDATE establecimientos SET activo = false WHERE id = $1', [est.hospital.id]);
    expect((await buscar('insulina')).body).toMatchObject({ total: 0, datos: [] });
    expect((await buscar('paracetamol')).body.total).toBe(0);
  });

  it('no devuelve nada si la consulta solo tiene signos', async () => {
    const res = await buscar('--');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ consulta: '', total: 0, datos: [] });
  });

  it('rechaza consultas de menos de dos letras', async () => {
    for (const q of ['', 'l']) {
      const res = await buscar(q);
      expect(res.status).toBe(400);
      expect(res.body.error.codigo).toBe('VALIDACION');
    }
  });
});
