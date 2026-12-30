import { Router } from 'express';

export const rutas = Router();

rutas.get('/salud', (_req, res) => {
  res.json({ estado: 'ok', servicio: 'tachira-emergency-api' });
});
