import { Writable } from 'node:stream';
import pino from 'pino';
import { pinoHttp } from 'pino-http';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { serializadores } from '../src/config/logger.js';

describe('privacidad de los logs', () => {
  it('no registra la cadena de consulta, las cabeceras ni el cuerpo', async () => {
    const lineas = [];
    const destino = new Writable({
      write(chunk, _enc, cb) {
        lineas.push(chunk.toString());
        cb();
      },
    });
    const app = express();
    app.use(
      pinoHttp({
        logger: pino({ serializers: serializadores }, destino),
        serializers: serializadores,
        wrapSerializers: false,
      }),
    );
    app.get('/x', (_req, res) => res.json({}));

    await request(app).get('/x?lat=7.7669&lng=-72.225').set('Authorization', 'Bearer secreto');

    const salida = lineas.join('');
    expect(salida).toContain('"ruta":"/x"');
    expect(salida).not.toContain('7.7669');
    expect(salida).not.toContain('72.225');
    expect(salida).not.toContain('secreto');
    expect(salida).not.toContain('headers');
  });
});
