import { Router } from 'express';
import { paramsId } from '../esquemas/comunes.js';
import * as esquemas from '../esquemas/usuarios.js';
import { autenticar, autorizar } from '../middlewares/auth.js';
import { validar } from '../middlewares/validar.js';
import * as auth from '../services/auth.js';

/** Administración de cuentas: solo para administradores. */
export function rutasUsuarios() {
  const rutas = Router();
  rutas.use(autenticar, autorizar('admin'));

  rutas.get('/', async (_req, res) => {
    res.json({ datos: await auth.listarUsuarios() });
  });

  rutas.post('/', validar({ body: esquemas.crear }), async (req, res) => {
    res.status(201).json(await auth.crearUsuario(req.datos.body));
  });

  rutas.patch('/:id', validar({ params: paramsId, body: esquemas.editar }), async (req, res) => {
    res.json(await auth.editarUsuario(req.datos.params.id, req.datos.body, req.usuario.id));
  });

  return rutas;
}
