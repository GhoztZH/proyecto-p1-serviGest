import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { authOf, clientIp, idParam, parse, requireRoles } from '../../../shared/http/http.js';
import type { TecnicoService } from '../application/tecnico.service.js';

const disponibilidadSchema = z.object({
  disponible: z.boolean({ error: 'Debe ser verdadero o falso' }),
});

/**
 * Rutas del técnico sobre su propia ficha (contrato OpenAPI, etiqueta Técnicos).
 * `/tecnicos/me/...` se registra antes que `/tecnicos/:id`.
 */
export function tecnicoRoutes(service: TecnicoService, authenticate: RequestHandler): Router {
  const router = Router();

  router.patch('/tecnicos/me/disponibilidad', authenticate, requireRoles('TECNICO'), async (req, res, next) => {
    try {
      const { disponible } = parse(disponibilidadSchema, req.body);
      res.json(await service.cambiarMiDisponibilidad(disponible, { actor: authOf(req), ip: clientIp(req) }));
    } catch (e) {
      next(e);
    }
  });

  router.get('/tecnicos/:id', authenticate, requireRoles('ADMIN', 'COORDINADOR', 'TECNICO'), async (req, res, next) => {
    try {
      res.json(await service.obtener(idParam(req), authOf(req)));
    } catch (e) {
      next(e);
    }
  });

  return router;
}
