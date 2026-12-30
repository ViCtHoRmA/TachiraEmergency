import request from 'supertest';
import { crearApp } from '../src/app.js';
import { consultar } from '../src/db/pool.js';
import { insertar } from '../src/repositories/establecimientos.js';
import { crearUsuario } from '../src/services/auth.js';

export const PASSWORD = 'ClaveDePrueba1';
const DIA = 24 * 60 * 60 * 1000;
const SIEMPRE = Object.fromEntries(
  ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'].map((d) => [
    d,
    [{ abre: '00:00', cierra: '23:59' }],
  ]),
);

export const vaciarTablas = () =>
  consultar(
    'TRUNCATE establecimientos, usuarios, reportes, historial_cambios RESTART IDENTITY CASCADE',
  );

/** Establecimientos con todos los estados posibles, cerca del centro de San Cristóbal. */
export async function sembrarEstablecimientos() {
  const reciente = new Date(Date.now() - 10 * DIA);
  const base = { lat: 7.767, lng: -72.225, fechaVerificacion: reciente, fuente: 'osm' };
  return {
    farmacia: await insertar({
      ...base,
      nombre: 'Farmacia San José',
      tipo: 'farmacia',
      horario: SIEMPRE,
      telefonos: ['0276-5550101'],
    }),
    hospital: await insertar({
      ...base,
      nombre: 'Hospital Central',
      tipo: 'hospital',
      es24h: true,
      servicios: ['urgencias', 'pediatria'],
      lat: 7.77,
    }),
    clinica: await insertar({
      ...base,
      nombre: 'Clínica Táchira',
      tipo: 'clinica',
      servicios: ['urgencias'],
      horario: null,
    }),
    vencida: await insertar({
      ...base,
      nombre: 'Farmacia Antigua',
      tipo: 'farmacia',
      es24h: true,
      fechaVerificacion: new Date(Date.now() - 400 * DIA),
    }),
    lejana: await insertar({ ...base, nombre: 'Bomberos Lejanos', tipo: 'bomberos', lat: 8.5 }),
    inactiva: await insertar({ ...base, nombre: 'Laboratorio Cerrado', tipo: 'laboratorio' }).then(
      async (est) => {
        await consultar('UPDATE establecimientos SET activo = false WHERE id = $1', [est.id]);
        return est;
      },
    ),
  };
}

/** Crea un usuario por rol y devuelve una función que firma peticiones con su token. */
export async function sembrarUsuarios(app, establecimientoId) {
  const usuarios = {};
  for (const rol of ['admin', 'moderador', 'institucion']) {
    const email = `${rol}@prueba.test`;
    const usuario = await crearUsuario({
      email,
      password: PASSWORD,
      rol,
      establecimientoId: rol === 'institucion' ? establecimientoId : null,
    });
    const res = await request(app).post('/api/v1/auth/login').send({ email, password: PASSWORD });
    usuarios[rol] = { ...usuario, ...res.body, bearer: `Bearer ${res.body.accessToken}` };
  }
  return usuarios;
}

/** App sin límites de peticiones que estorben a las pruebas. */
export const appDePrueba = (limites = {}) =>
  crearApp({
    limites: {
      login: { ventanaMs: 60000, maximo: 1000 },
      registro: { ventanaMs: 60000, maximo: 1000 },
      reportes: { ventanaMs: 60000, maximo: 1000 },
      ...limites,
    },
  });
