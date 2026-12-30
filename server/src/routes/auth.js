import { Router } from 'express';
import * as esquemas from '../esquemas/usuarios.js';
import { autenticar } from '../middlewares/auth.js';
import { validar } from '../middlewares/validar.js';
import * as auth from '../services/auth.js';

/** @param {{ login: import('express').RequestHandler, registro: import('express').RequestHandler }} limites */
export function rutasAuth(limites) {
  const rutas = Router();

  rutas.post(
    '/registro',
    limites.registro,
    validar({ body: esquemas.registro }),
    async (req, res) => {
      const usuario = await auth.registrar(req.datos.body);
      res.status(201).json({
        usuario,
        mensaje: 'Solicitud recibida. Un administrador debe aprobar la cuenta.',
      });
    },
  );

  rutas.post('/login', limites.login, validar({ body: esquemas.login }), async (req, res) => {
    res.json(await auth.iniciarSesion(req.datos.body));
  });

  rutas.post('/refresh', limites.login, validar({ body: esquemas.refresh }), async (req, res) => {
    res.json(await auth.refrescar(req.datos.body.refreshToken));
  });

  rutas.get('/yo', autenticar, async (req, res) => {
    res.json({ usuario: await auth.perfil(req.usuario.id) });
  });

  return rutas;
}
