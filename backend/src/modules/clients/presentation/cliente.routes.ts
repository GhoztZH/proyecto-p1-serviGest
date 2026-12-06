import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import {
  authOf,
  booleanoQuery,
  clientIp,
  emailSchema,
  idParam,
  paginacionSchema,
  parse,
  passwordSchema,
  requireRoles,
  textoOpcional,
  textoRequerido,
} from '../../../shared/http/http.js';
import type { ClienteService } from '../application/cliente.service.js';

const filtroClientesSchema = paginacionSchema.extend({
  q: z.string().trim().max(100).optional(),
  activo: booleanoQuery.optional(),
});

const identificacionSchema = z
  .string({ error: 'La identificación es obligatoria' })
  .trim()
  .regex(/^(\d{10}|\d{13})$/, 'Debe tener 10 dígitos (cédula) o 13 (RUC)');

const sedeSchema = z.object({
  nombre: textoRequerido('El nombre de la sede', 2, 100),
  direccion: textoRequerido('La dirección', 5, 255),
});

const cuentaSchema = z.object({
  email: emailSchema,
  password: passwordSchema.optional(),
});

const clienteNuevoSchema = z.object({
  identificacion: identificacionSchema,
  razon_social: textoRequerido('La razón social', 3, 150),
  email: emailSchema,
  telefono: textoOpcional(20),
  direccion: textoOpcional(255),
  sedes: z.array(sedeSchema).max(50, 'Máximo 50 sedes').optional(),
  cuenta: cuentaSchema.optional(),
});

const clienteCambiosSchema = z
  .object({
    identificacion: identificacionSchema.optional(),
    razon_social: textoRequerido('La razón social', 3, 150).optional(),
    email: emailSchema.optional(),
    telefono: textoOpcional(20),
    direccion: textoOpcional(255),
    activo: z.boolean({ error: 'Debe ser verdadero o falso' }).optional(),
    cuenta: cuentaSchema.optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: 'Indique al menos un campo a actualizar' });

const sedeCambiosSchema = z
  .object({
    nombre: textoRequerido('El nombre de la sede', 2, 100).optional(),
    direccion: textoRequerido('La dirección', 5, 255).optional(),
    activo: z.boolean({ error: 'Debe ser verdadero o falso' }).optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: 'Indique al menos un campo a actualizar' });

/** Rutas de clientes y sedes (contrato OpenAPI, etiqueta Clientes). Solo el ADMIN escribe. */
export function clienteRoutes(service: ClienteService, authenticate: RequestHandler): Router {
  const router = Router();
  const admin = [authenticate, requireRoles('ADMIN')];
  const ctx = (req: Parameters<RequestHandler>[0]) => ({ actor: authOf(req), ip: clientIp(req) });

  router.get('/clientes', authenticate, requireRoles('ADMIN', 'COORDINADOR'), async (req, res, next) => {
    try {
      res.json(await service.listar(parse(filtroClientesSchema, req.query)));
    } catch (e) {
      next(e);
    }
  });

  router.post('/clientes', ...admin, async (req, res, next) => {
    try {
      res.status(201).json(await service.crear(parse(clienteNuevoSchema, req.body), ctx(req)));
    } catch (e) {
      next(e);
    }
  });

  router.get('/clientes/:id', authenticate, async (req, res, next) => {
    try {
      res.json(await service.obtener(idParam(req), authOf(req)));
    } catch (e) {
      next(e);
    }
  });

  router.put('/clientes/:id', ...admin, async (req, res, next) => {
    try {
      res.json(await service.actualizar(idParam(req), parse(clienteCambiosSchema, req.body), ctx(req)));
    } catch (e) {
      next(e);
    }
  });

  router.delete('/clientes/:id', ...admin, async (req, res, next) => {
    try {
      await service.eliminar(idParam(req), ctx(req));
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  router.get('/clientes/:id/sedes', authenticate, async (req, res, next) => {
    try {
      res.json({ data: await service.listarSedes(idParam(req), authOf(req)) });
    } catch (e) {
      next(e);
    }
  });

  router.post('/clientes/:id/sedes', ...admin, async (req, res, next) => {
    try {
      res.status(201).json(await service.crearSede(idParam(req), parse(sedeSchema, req.body), ctx(req)));
    } catch (e) {
      next(e);
    }
  });

  router.put('/clientes/:id/sedes/:sedeId', ...admin, async (req, res, next) => {
    try {
      res.json(await service.actualizarSede(idParam(req), idParam(req, 'sedeId'), parse(sedeCambiosSchema, req.body), ctx(req)));
    } catch (e) {
      next(e);
    }
  });

  router.delete('/clientes/:id/sedes/:sedeId', ...admin, async (req, res, next) => {
    try {
      await service.eliminarSede(idParam(req), idParam(req, 'sedeId'), ctx(req));
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  return router;
}
