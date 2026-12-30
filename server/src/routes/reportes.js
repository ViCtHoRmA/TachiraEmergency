import { Router } from 'express';
import { paramsId } from '../esquemas/comunes.js';
import * as esquemas from '../esquemas/reportes.js';
import { autenticar, autorizar } from '../middlewares/auth.js';
import { validar } from '../middlewares/validar.js';
import * as moderacion from '../services/moderacion.js';

/** @param {{ reportes: import('express').RequestHandler }} limites */
export function rutasReportes(limites) {
  const rutas = Router();
  const moderadores = [autenticar, autorizar('moderador', 'admin')];
  const resolver = validar({ params: paramsId, body: esquemas.resolver });

  // Público: no hace falta cuenta para reportar (F1.12).
  rutas.post('/', limites.reportes, validar({ body: esquemas.crear }), async (req, res) => {
    const reporte = await moderacion.crearReporte(req.datos.body);
    res.status(201).json({ id: reporte.id, estado: reporte.estado, creadoEn: reporte.creadoEn });
  });

  rutas.get('/', moderadores, validar({ query: esquemas.consultaListado }), async (req, res) => {
    res.json(await moderacion.listarReportes(req.datos.query));
  });

  rutas.get('/siguiente', moderadores, async (_req, res) => {
    res.json({ reporte: await moderacion.siguienteReporte() });
  });

  rutas.post('/:id/aprobar', moderadores, resolver, async (req, res) => {
    const { params, body } = req.datos;
    res.json(await moderacion.aprobar(params.id, req.usuario.id, body.comentario));
  });

  rutas.post('/:id/rechazar', moderadores, resolver, async (req, res) => {
    const { params, body } = req.datos;
    res.json(await moderacion.rechazar(params.id, req.usuario.id, body.comentario));
  });

  rutas.post('/:id/deshacer', moderadores, validar({ params: paramsId }), async (req, res) => {
    res.json(await moderacion.deshacer(req.datos.params.id));
  });

  return rutas;
}
