import { Router } from 'express';
import { paramsId } from '../esquemas/comunes.js';
import * as esquemas from '../esquemas/establecimientos.js';
import { prohibido } from '../errores.js';
import { autenticar, autenticarOpcional, autorizar } from '../middlewares/auth.js';
import { validar } from '../middlewares/validar.js';
import * as servicio from '../services/establecimientos.js';

/** Los establecimientos dados de baja solo los ve un administrador. */
const esAdmin = (req) => req.usuario?.rol === 'admin';

export function rutasEstablecimientos() {
  const rutas = Router();
  const soloAdmin = [autenticar, autorizar('admin')];

  rutas.get(
    '/',
    autenticarOpcional,
    validar({ query: esquemas.consultaListado }),
    async (req, res) => {
      const filtros = req.datos.query;
      if (filtros.incluirInactivos && !esAdmin(req)) throw prohibido();
      res.json(await servicio.listar(filtros));
    },
  );

  rutas.get('/:id', autenticarOpcional, validar({ params: paramsId }), async (req, res) => {
    res.json(await servicio.obtener(req.datos.params.id, { incluirInactivos: esAdmin(req) }));
  });

  rutas.get(
    '/:id/historial',
    autenticarOpcional,
    validar({ params: paramsId }),
    async (req, res) => {
      const datos = await servicio.historialDe(req.datos.params.id, {
        incluirInactivos: esAdmin(req),
      });
      res.json({ datos });
    },
  );

  rutas.post('/', soloAdmin, validar({ body: esquemas.crear }), async (req, res) => {
    res.status(201).json(await servicio.crear(req.datos.body, req.usuario.id));
  });

  rutas.patch(
    '/:id',
    soloAdmin,
    validar({ params: paramsId, body: esquemas.editar }),
    async (req, res) => {
      res.json(await servicio.editar(req.datos.params.id, req.datos.body, req.usuario.id));
    },
  );

  rutas.delete('/:id', soloAdmin, validar({ params: paramsId }), async (req, res) => {
    res.json(await servicio.darDeBaja(req.datos.params.id, req.usuario.id));
  });

  rutas.post('/:id/verificar', soloAdmin, validar({ params: paramsId }), async (req, res) => {
    res.json(await servicio.marcarVerificado(req.datos.params.id, req.usuario.id));
  });

  return rutas;
}
