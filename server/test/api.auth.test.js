import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { env } from '../src/config/env.js';
import { cerrarPool, consultar } from '../src/db/pool.js';
import { openapi } from '../src/docs/openapi.js';
import { crearRutas } from '../src/routes/index.js';
import { appDePrueba, PASSWORD, sembrarEstablecimientos, sembrarUsuarios, vaciarTablas } from './ayudas.js';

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

const comoAdmin = (peticion) => peticion.set('Authorization', usuarios.admin.bearer);

describe('POST /auth/login', () => {
  it('devuelve los tokens y el usuario, sin el hash', async () => {
    const res = await request(app)
      .post(`${API}/auth/login`)
      .send({ email: ' ADMIN@prueba.test ', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.usuario).toMatchObject({ email: 'admin@prueba.test', rol: 'admin' });
    expect(JSON.stringify(res.body)).not.toMatch(/hash/i);
    expect(jwt.verify(res.body.accessToken, env.JWT_SECRET).rol).toBe('admin');
  });

  it('responde 401 con el mismo mensaje si falla el email o la contraseña', async () => {
    const a = await request(app).post(`${API}/auth/login`).send({ email: 'admin@prueba.test', password: 'x' });
    const b = await request(app).post(`${API}/auth/login`).send({ email: 'nadie@prueba.test', password: 'x' });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body).toEqual(b.body);
  });

  it('responde 400 si faltan datos o el JSON está mal formado', async () => {
    expect((await request(app).post(`${API}/auth/login`).send({ email: 'no-es-email' })).status).toBe(400);
    const res = await request(app)
      .post(`${API}/auth/login`)
      .set('Content-Type', 'application/json')
      .send('{mal');
    expect(res.status).toBe(400);
    expect(res.body.error.codigo).toBe('PETICION_INVALIDA');
  });

  it('limita los intentos por IP', async () => {
    const limitada = appDePrueba({ login: { ventanaMs: 60000, maximo: 2 } });
    const intento = () =>
      request(limitada).post(`${API}/auth/login`).send({ email: 'nadie@prueba.test', password: 'x' });
    expect((await intento()).status).toBe(401);
    expect((await intento()).status).toBe(401);
    const res = await intento();
    expect(res.status).toBe(429);
    expect(res.body.error.codigo).toBe('DEMASIADAS_PETICIONES');
  });
});

describe('POST /auth/refresh y GET /auth/yo', () => {
  it('renueva la sesión con el refresh token', async () => {
    const res = await request(app)
      .post(`${API}/auth/refresh`)
      .send({ refreshToken: usuarios.moderador.refreshToken });
    expect(res.status).toBe(200);
    const yo = await request(app).get(`${API}/auth/yo`).set('Authorization', `Bearer ${res.body.accessToken}`);
    expect(yo.status).toBe(200);
    expect(yo.body.usuario.rol).toBe('moderador');
  });

  it('no acepta un access token como refresh, ni al revés', async () => {
    const res = await request(app)
      .post(`${API}/auth/refresh`)
      .send({ refreshToken: usuarios.moderador.accessToken });
    expect(res.status).toBe(401);
    const yo = await request(app)
      .get(`${API}/auth/yo`)
      .set('Authorization', `Bearer ${usuarios.moderador.refreshToken}`);
    expect(yo.status).toBe(401);
  });

  it('rechaza tokens ausentes, mal formados, expirados o sin firma', async () => {
    const expirado = jwt.sign({ rol: 'admin' }, env.JWT_SECRET, { subject: '1', expiresIn: -10 });
    const sinFirma = jwt.sign({ rol: 'admin' }, '', { subject: '1', algorithm: 'none' });
    for (const cabecera of [undefined, 'Bearer', 'Basic abc', `Bearer ${expirado}`, `Bearer ${sinFirma}`]) {
      const peticion = request(app).get(`${API}/auth/yo`);
      if (cabecera) peticion.set('Authorization', cabecera);
      const res = await peticion;
      expect(res.status, String(cabecera)).toBe(401);
      expect(res.body.error.codigo).toBe('NO_AUTENTICADO');
    }
  });
});

describe('registro y administración de cuentas', () => {
  const solicitud = { email: 'clinica@prueba.test', password: 'OtraClave123' };
  let pendiente;

  it('POST /auth/registro crea una cuenta de institución inactiva', async () => {
    const res = await request(app)
      .post(`${API}/auth/registro`)
      .send({ ...solicitud, establecimientoId: est.clinica.id });
    expect(res.status).toBe(201);
    expect(res.body.usuario).toMatchObject({
      rol: 'institucion',
      activo: false,
      establecimientoId: est.clinica.id,
    });
    pendiente = res.body.usuario;
    const login = await request(app).post(`${API}/auth/login`).send(solicitud);
    expect(login.status).toBe(403);
    expect(login.body.error.codigo).toBe('CUENTA_INACTIVA');
  });

  it('POST /auth/registro responde 409, 400 y no deja elegir el rol', async () => {
    const ruta = `${API}/auth/registro`;
    const repetido = await request(app).post(ruta).send({ ...solicitud, establecimientoId: est.clinica.id });
    expect(repetido.status).toBe(409);
    const cuerpos = [
      { ...solicitud, email: 'a@prueba.test', establecimientoId: 99999 },
      { ...solicitud, email: 'b@prueba.test', establecimientoId: est.inactiva.id },
      { ...solicitud, email: 'c@prueba.test', establecimientoId: est.clinica.id, rol: 'admin' },
      { email: 'd@prueba.test', password: 'corta', establecimientoId: est.clinica.id },
    ];
    for (const cuerpo of cuerpos) {
      expect((await request(app).post(ruta).send(cuerpo)).status, cuerpo.email).toBe(400);
    }
  });

  it('GET /usuarios es solo para administradores', async () => {
    expect((await request(app).get(`${API}/usuarios`)).status).toBe(401);
    const mod = await request(app).get(`${API}/usuarios`).set('Authorization', usuarios.moderador.bearer);
    expect(mod.status).toBe(403);
    const res = await comoAdmin(request(app).get(`${API}/usuarios`));
    expect(res.status).toBe(200);
    expect(res.body.datos).toHaveLength(4);
    expect(res.body.datos[0]).toMatchObject({ email: solicitud.email, activo: false });
    expect(JSON.stringify(res.body)).not.toMatch(/hash/i);
  });

  it('PATCH /usuarios/:id aprueba la cuenta y entonces puede iniciar sesión', async () => {
    const res = await comoAdmin(request(app).patch(`${API}/usuarios/${pendiente.id}`)).send({ activo: true });
    expect(res.status).toBe(200);
    expect(res.body.activo).toBe(true);
    const login = await request(app).post(`${API}/auth/login`).send(solicitud);
    expect(login.status).toBe(200);
    expect(jwt.decode(login.body.accessToken).est).toBe(est.clinica.id);
  });

  it('PATCH /usuarios/:id valida y protege la cuenta del propio admin', async () => {
    const ruta = `${API}/usuarios/${pendiente.id}`;
    expect((await comoAdmin(request(app).patch(ruta)).send({})).status).toBe(400);
    expect((await comoAdmin(request(app).patch(ruta)).send({ establecimientoId: null })).status).toBe(400);
    expect((await comoAdmin(request(app).patch(ruta)).send({ establecimientoId: 99999 })).status).toBe(400);
    expect((await comoAdmin(request(app).patch(`${API}/usuarios/99999`)).send({ activo: false })).status).toBe(404);
    const propio = await comoAdmin(request(app).patch(`${API}/usuarios/${usuarios.admin.id}`)).send({
      activo: false,
    });
    expect(propio.status).toBe(409);

    const aModerador = await comoAdmin(request(app).patch(ruta)).send({ rol: 'moderador', password: 'NuevaClave99' });
    expect(aModerador.body).toMatchObject({ rol: 'moderador', establecimientoId: null });
    const login = await request(app)
      .post(`${API}/auth/login`)
      .send({ email: solicitud.email, password: 'NuevaClave99' });
    expect(login.status).toBe(200);
  });

  it('una cuenta desactivada no puede renovar la sesión ni ver su perfil', async () => {
    const { id, refreshToken, bearer } = usuarios.institucion;
    await comoAdmin(request(app).patch(`${API}/usuarios/${id}`)).send({ activo: false });
    expect((await request(app).post(`${API}/auth/refresh`).send({ refreshToken })).status).toBe(401);
    expect((await request(app).get(`${API}/auth/yo`).set('Authorization', bearer)).status).toBe(401);
  });

  it('POST /usuarios crea cuentas activas y valida', async () => {
    const ruta = `${API}/usuarios`;
    const nueva = { email: 'mod2@prueba.test', password: 'ClaveSegura1', rol: 'moderador' };
    const res = await comoAdmin(request(app).post(ruta)).send(nueva);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ rol: 'moderador', activo: true });
    expect((await comoAdmin(request(app).post(ruta)).send(nueva)).status).toBe(409);
    const sinEst = await comoAdmin(request(app).post(ruta)).send({
      ...nueva,
      email: 'inst2@prueba.test',
      rol: 'institucion',
    });
    expect(sinEst.status).toBe(400);
    expect((await request(app).post(ruta).send(nueva)).status).toBe(401);
    const { rows } = await consultar(`SELECT password_hash FROM usuarios WHERE email = $1`, [nueva.email]);
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$/);
  });
});

describe('documentación', () => {
  it('sirve la especificación y Swagger UI', async () => {
    const spec = await request(app).get('/api/docs/openapi.json');
    expect(spec.status).toBe(200);
    expect(spec.body.openapi).toMatch(/^3\./);
    const ui = await request(app).get('/api/docs/');
    expect(ui.status).toBe(200);
    expect(ui.text).toContain('swagger-ui');
  });

  it('documenta todas las rutas de la API, y solo esas', () => {
    const reales = [];
    const recorrer = (router, prefijo) => {
      for (const capa of router.stack) {
        const base = capa.matchers?.[0]?.('/__x__') ? '' : null;
        if (capa.route) {
          for (const metodo of Object.keys(capa.route.methods)) {
            const ruta = `${prefijo}${capa.route.path}`.replace(/:(\w+)/g, '{$1}').replace(/(.)\/$/, '$1');
            reales.push(`${metodo} ${ruta}`);
          }
        } else if (capa.handle?.stack && base !== undefined) {
          recorrer(capa.handle, `${prefijo}${capa.__prefijo ?? ''}`);
        }
      }
    };
    // Express 5 no expone el prefijo de un sub-router: se recorre cada uno con su prefijo conocido.
    const raiz = crearRutas();
    const prefijos = ['/auth', '/establecimientos', '/reportes', '/usuarios'];
    let n = 0;
    for (const capa of raiz.stack) {
      if (capa.route) recorrer({ stack: [capa] }, '');
      else if (capa.handle?.stack) recorrer(capa.handle, prefijos[n++]);
    }
    const documentadas = Object.entries(openapi.paths).flatMap(([ruta, metodos]) =>
      Object.keys(metodos)
        .filter((m) => m !== 'parameters')
        .map((m) => `${m} ${ruta}`),
    );
    expect(reales.length).toBeGreaterThan(15);
    expect(documentadas.sort()).toEqual(reales.sort());
  });
});
