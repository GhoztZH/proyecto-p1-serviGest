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
import type { TecnicoService } from '../application/tecnico.service.js';

const disponibilidadSchema = z.object({
  disponible: z.boolean({ error: 'Debe ser verdadero o falso' }),
});

const filtroTecnicosSchema = paginacionSchema.extend({
  q: z.string().trim().max(100).optional(),
  especialidad_id: z.coerce.number({ error: 'Debe ser un número' }).int().min(1).optional(),
  disponible: booleanoQuery.optional(),
  activo: booleanoQuery.optional(),
});

const cedulaSchema = z.string({ error: 'La cédula es obligatoria' }).trim().regex(/^\d{10}$/, 'La cédula debe tener 10 dígitos');
const cargaSchema = z.number({ error: 'Debe ser un número' }).int('Debe ser un entero').min(1, 'Mínimo 1').max(50, 'Máximo 50');
const especialidadesSchema = z
  .array(z.number().int().min(1), { error: 'Debe ser una lista de especialidades' })
  .min(1, 'Indique al menos una especialidad');

const tecnicoNuevoSchema = z.object({
  nombre: textoRequerido('El nombre', 3, 120),
  email: emailSchema,
  password: passwordSchema,
  cedula: cedulaSchema,
  telefono: textoOpcional(20),
  max_solicitudes_activas: cargaSchema.optional(),
  especialidades: especialidadesSchema,
});

const tecnicoCambiosSchema = z
  .object({
    nombre: textoRequerido('El nombre', 3, 120).optional(),
    email: emailSchema.optional(),
    cedula: cedulaSchema.optional(),
    telefono: textoOpcional(20),
    disponible: z.boolean({ error: 'Debe ser verdadero o falso' }).optional(),
    max_solicitudes_activas: cargaSchema.optional(),
    activo: z.boolean({ error: 'Debe ser verdadero o falso' }).optional(),
    especialidades: especialidadesSchema.optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: 'Indique al menos un campo a actualizar' });

/**
 * Rutas de técnicos (contrato OpenAPI, etiqueta Técnicos).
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

  router.get('/tecnicos', authenticate, requireRoles('ADMIN', 'COORDINADOR'), async (req, res, next) => {
    try {
      res.json(await service.listar(parse(filtroTecnicosSchema, req.query)));
    } catch (e) {
      next(e);
    }
  });

  router.post('/tecnicos', authenticate, requireRoles('ADMIN'), async (req, res, next) => {
    try {
      const datos = parse(tecnicoNuevoSchema, req.body);
      res.status(201).json(await service.crear(datos, { actor: authOf(req), ip: clientIp(req) }));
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

  router.put('/tecnicos/:id', authenticate, requireRoles('ADMIN'), async (req, res, next) => {
    try {
      const cambios = parse(tecnicoCambiosSchema, req.body);
      res.json(await service.actualizar(idParam(req), cambios, { actor: authOf(req), ip: clientIp(req) }));
    } catch (e) {
      next(e);
    }
  });

  router.delete('/tecnicos/:id', authenticate, requireRoles('ADMIN'), async (req, res, next) => {
    try {
      await service.eliminar(idParam(req), { actor: authOf(req), ip: clientIp(req) });
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  return router;
}
