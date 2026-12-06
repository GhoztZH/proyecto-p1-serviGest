import { z } from 'zod';
import {
  booleanoQuery,
  emailSchema,
  paginacionSchema,
  passwordSchema,
  textoOpcional,
  textoRequerido,
} from '../../../shared/http/http.js';

export const filtroClientesSchema = paginacionSchema.extend({
  q: z.string().trim().max(100).optional(),
  activo: booleanoQuery.optional(),
});

export const sedeNuevaSchema = z.object({
  nombre: textoRequerido('El nombre de la sede', 2, 100),
  direccion: textoRequerido('La dirección de la sede', 3, 255),
});

export const sedeActualizarSchema = z
  .object({
    nombre: textoRequerido('El nombre de la sede', 2, 100).optional(),
    direccion: textoRequerido('La dirección de la sede', 3, 255).optional(),
    activo: z.boolean({ error: 'Debe ser verdadero o falso' }).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Indique al menos un campo a actualizar' });

const identificacionSchema = z
  .string({ error: 'La identificación es obligatoria' })
  .trim()
  .regex(/^\d{10}(\d{3})?$/, 'Debe tener 10 dígitos (cédula) o 13 dígitos (RUC)');

export const clienteNuevoSchema = z.object({
  identificacion: identificacionSchema,
  razon_social: textoRequerido('La razón social', 2, 150),
  email: emailSchema,
  telefono: textoOpcional(20),
  direccion: textoOpcional(255),
  sedes: z.array(sedeNuevaSchema).max(50, 'Máximo 50 sedes iniciales').optional(),
  cuenta: z
    .object({
      email: emailSchema,
      password: passwordSchema,
    })
    .optional(),
});

export const clienteActualizarSchema = z
  .object({
    identificacion: identificacionSchema.optional(),
    razon_social: textoRequerido('La razón social', 2, 150).optional(),
    email: emailSchema.optional(),
    telefono: textoOpcional(20),
    direccion: textoOpcional(255),
    activo: z.boolean({ error: 'Debe ser verdadero o falso' }).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Indique al menos un campo a actualizar' });
