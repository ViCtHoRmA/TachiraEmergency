import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../src/app.js';

const app = crearApp();

describe('GET /api/v1/salud', () => {
  it('responde 200 con el estado del servicio', async () => {
    const res = await request(app).get('/api/v1/salud');
    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('ok');
  });

  it('responde 404 en rutas desconocidas', async () => {
    const res = await request(app).get('/api/v1/no-existe');
    expect(res.status).toBe(404);
    expect(res.body.error.codigo).toBe('NO_ENCONTRADO');
  });
});
