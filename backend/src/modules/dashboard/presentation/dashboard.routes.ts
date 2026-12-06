import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { authOf, parse } from '../../../shared/http/http.js';
import type { IndicadoresService } from '../application/indicadores.service.js';

const fecha = z.string({ error: 'Debe ser una fecha' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Use el formato AAAA-MM-DD');
const entero = z.coerce.number({ error: 'Debe ser un número' }).int('Debe ser un entero').min(1, 'Debe ser mayor que cero');

const consultaSchema = z.object({
  desde: fecha.optional(),
  hasta: fecha.optional(),
  categoria_id: entero.optional(),
  prioridad_id: entero.optional(),
  cliente_id: entero.optional(),
  tecnico_id: entero.optional(),
});

/** Indicadores agregados; el alcance (global, empresa o propias) lo decide el rol del usuario. */
export function dashboardRoutes(service: IndicadoresService, authenticate: RequestHandler): Router {
  const router = Router();

  router.get('/dashboard/indicadores', authenticate, async (req, res, next) => {
    try {
      const q = parse(consultaSchema, req.query);
      res.json(
        await service.obtener(authOf(req), {
          desde: q.desde,
          hasta: q.hasta,
          categoriaId: q.categoria_id,
          prioridadId: q.prioridad_id,
          clienteId: q.cliente_id,
          tecnicoId: q.tecnico_id,
        }),
      );
    } catch (e) {
      next(e);
    }
  });

  return router;
}
