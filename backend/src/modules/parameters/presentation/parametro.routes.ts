import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { authOf, clientIp, parse, requireRoles } from '../../../shared/http/http.js';
import type { ParametroService } from '../application/parametro.service.js';

const valorSchema = z.object({
  valor: z.string({ error: 'El valor es obligatorio' }).trim().min(1, 'El valor es obligatorio').max(255, 'Máximo 255 caracteres'),
});

/** Parámetros operativos (contrato OpenAPI): consulta ADMIN y COORDINADOR; edita solo ADMIN. */
export function parametroRoutes(service: ParametroService, authenticate: RequestHandler): Router {
  const router = Router();

  router.get('/parametros', authenticate, requireRoles('ADMIN', 'COORDINADOR'), async (_req, res, next) => {
    try {
      res.json({ data: await service.listar() });
    } catch (e) {
      next(e);
    }
  });

  router.put('/parametros/:clave', authenticate, requireRoles('ADMIN'), async (req, res, next) => {
    try {
      const { valor } = parse(valorSchema, req.body);
      res.json(await service.actualizar(String(req.params.clave), valor, { actor: authOf(req), ip: clientIp(req) }));
    } catch (e) {
      next(e);
    }
  });

  return router;
}
