import { Router, type RequestHandler } from 'express';
import { authOf, clientIp, idParam, parse, requireRoles } from '../../../shared/http/http.js';
import type { ClientService } from '../application/client.service.js';
import {
  clienteActualizarSchema,
  clienteNuevoSchema,
  filtroClientesSchema,
  sedeActualizarSchema,
  sedeNuevaSchema,
} from './client.schemas.js';

export function clientRoutes(service: ClientService, authenticate: RequestHandler): Router {
  const router = Router();
  router.use('/clientes', authenticate);

  router.get('/clientes', requireRoles('ADMIN', 'COORDINADOR'), async (req, res, next) => {
    try {
      res.json(await service.listar(parse(filtroClientesSchema, req.query)));
    } catch (e) {
      next(e);
    }
  });

  router.post('/clientes', requireRoles('ADMIN'), async (req, res, next) => {
    try {
      const datos = parse(clienteNuevoSchema, req.body);
      res.status(201).json(await service.crear(datos, { actor: authOf(req), ip: clientIp(req) }));
    } catch (e) {
      next(e);
    }
  });

  router.get('/clientes/:id', requireRoles('ADMIN', 'COORDINADOR', 'CLIENTE'), async (req, res, next) => {
    try {
      res.json(await service.obtener(idParam(req), authOf(req)));
    } catch (e) {
      next(e);
    }
  });

  router.put('/clientes/:id', requireRoles('ADMIN'), async (req, res, next) => {
    try {
      const cambios = parse(clienteActualizarSchema, req.body);
      res.json(await service.actualizar(idParam(req), cambios, { actor: authOf(req), ip: clientIp(req) }));
    } catch (e) {
      next(e);
    }
  });

  router.delete('/clientes/:id', requireRoles('ADMIN'), async (req, res, next) => {
    try {
      await service.eliminar(idParam(req), { actor: authOf(req), ip: clientIp(req) });
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  router.get('/clientes/:id/sedes', requireRoles('ADMIN', 'COORDINADOR', 'CLIENTE'), async (req, res, next) => {
    try {
      const data = await service.listarSedes(idParam(req), authOf(req));
      res.json({ data });
    } catch (e) {
      next(e);
    }
  });

  router.post('/clientes/:id/sedes', requireRoles('ADMIN'), async (req, res, next) => {
    try {
      const datos = parse(sedeNuevaSchema, req.body);
      res.status(201).json(await service.crearSede(idParam(req), datos, { actor: authOf(req), ip: clientIp(req) }));
    } catch (e) {
      next(e);
    }
  });

  router.put('/clientes/:id/sedes/:sedeId', requireRoles('ADMIN'), async (req, res, next) => {
    try {
      const cambios = parse(sedeActualizarSchema, req.body);
      res.json(
        await service.actualizarSede(idParam(req), idParam(req, 'sedeId'), cambios, {
          actor: authOf(req),
          ip: clientIp(req),
        }),
      );
    } catch (e) {
      next(e);
    }
  });

  router.delete('/clientes/:id/sedes/:sedeId', requireRoles('ADMIN'), async (req, res, next) => {
    try {
      await service.eliminarSede(idParam(req), idParam(req, 'sedeId'), { actor: authOf(req), ip: clientIp(req) });
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  return router;
}
