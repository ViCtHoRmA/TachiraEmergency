import { Router } from 'express';
import { z } from 'zod';
import { validar } from '../middlewares/validar.js';
import { buscarMedicamento } from '../services/medicamentos.js';

const consulta = z.object({
  q: z.string().trim().min(2, 'Escribe al menos dos letras').max(80),
  limite: z.coerce.number().int().min(1).max(100).default(50),
});

export function rutasMedicamentos() {
  const rutas = Router();
  // Público: dónde hay un medicamento, según los reportes aprobados (F1.7).
  rutas.get('/', validar({ query: consulta }), async (req, res) => {
    const { q, limite } = req.datos.query;
    res.json(await buscarMedicamento(q, limite));
  });
  return rutas;
}
