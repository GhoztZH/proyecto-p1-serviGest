import { describe, expect, it } from 'vitest';
import type { AuthUser } from '../../../src/shared/domain/auth-user.js';
import { BusinessRuleError, ForbiddenError } from '../../../src/shared/domain/errors.js';
import { puedeAdjuntar, puedeAportar, puedeVerSolicitud } from '../../../src/modules/requests/domain/rules/acceso.js';
import {
  transicionesPermitidas,
  validarComentarioTransicion,
  validarResolucion,
  validarTransicion,
} from '../../../src/modules/requests/domain/rules/transiciones.js';

const cliente: AuthUser = {
  id: 70,
  email: 'cliente@example.test',
  nombre: 'Cliente',
  rol: 'CLIENTE',
  clienteId: 7,
  tecnicoId: null,
};

const tecnico: AuthUser = {
  id: 80,
  email: 'tecnico@example.test',
  nombre: 'Técnico',
  rol: 'TECNICO',
  clienteId: null,
  tecnicoId: 8,
};

const admin: AuthUser = {
  id: 1,
  email: 'admin@example.test',
  nombre: 'Admin',
  rol: 'ADMIN',
  clienteId: null,
  tecnicoId: null,
};

const solicitud = {
  cliente_id: 7,
  tecnico_id: 8,
  estado: 'ASIGNADA' as const,
};

describe('request access rules', () => {
  it('scopes customer and technician access to their own service request', () => {
    expect(puedeVerSolicitud(cliente, solicitud)).toBe(true);
    expect(puedeVerSolicitud({ ...cliente, clienteId: 9 }, solicitud)).toBe(false);
    expect(puedeVerSolicitud(tecnico, solicitud)).toBe(true);
    expect(puedeVerSolicitud({ ...tecnico, tecnicoId: 9 }, solicitud)).toBe(false);
    expect(puedeVerSolicitud(admin, solicitud)).toBe(true);
  });

  it('prevents contributions once a request is closed or cancelled', () => {
    expect(puedeAportar(cliente, solicitud)).toBe(true);
    expect(puedeAportar(cliente, { ...solicitud, estado: 'CERRADA' })).toBe(false);
    expect(puedeAportar(cliente, { ...solicitud, estado: 'CANCELADA' })).toBe(false);
  });

  it('limits customer and technician transitions while allowing management actions', () => {
    // Según el contrato, ASIGNADA → CANCELADA es solo de ADMIN/COORDINADOR: el cliente
    // ya no puede cancelar una vez que hay un técnico asignado.
    expect(transicionesPermitidas(cliente, solicitud)).toEqual([]);
    // El técnico asignado puede empezar o pedir más detalles al cliente antes de empezar.
    expect(transicionesPermitidas(tecnico, solicitud)).toEqual(['EN_PROCESO', 'PENDIENTE_INFO']);
    expect(transicionesPermitidas(admin, solicitud)).toContain('PENDIENTE_INFO');
    expect(() => validarTransicion(cliente, solicitud, 'EN_PROCESO')).toThrow(ForbiddenError);
    expect(() => validarTransicion(admin, solicitud, 'CERRADA')).toThrow(BusinessRuleError);
  });

  it('allows the owning customer to cancel while registered/approved and to close a resolved request (D2)', () => {
    expect(transicionesPermitidas(cliente, { ...solicitud, estado: 'REGISTRADA' })).toEqual(['CANCELADA']);
    expect(transicionesPermitidas(cliente, { ...solicitud, estado: 'APROBADA' })).toEqual(['CANCELADA']);
    expect(transicionesPermitidas(cliente, { ...solicitud, estado: 'RESUELTA' })).toEqual(['CERRADA']);
    expect(() => validarTransicion(cliente, { ...solicitud, estado: 'RESUELTA' }, 'CERRADA')).not.toThrow();
  });

  it('requires a resolución of at least 20 characters to resolve a request (D5)', () => {
    expect(() => validarResolucion('muy corta', 'RESUELTA')).toThrow(BusinessRuleError);
    expect(() => validarResolucion('a'.repeat(19), 'RESUELTA')).toThrow(BusinessRuleError);
    expect(() => validarResolucion('a'.repeat(20), 'RESUELTA')).not.toThrow();
    expect(() => validarResolucion(undefined, 'EN_PROCESO')).not.toThrow();
  });

  it('requires a comentario for CANCELADA, PENDIENTE_INFO and rejecting a resolución (D3/D4)', () => {
    expect(() => validarComentarioTransicion('EN_PROCESO', 'PENDIENTE_INFO', undefined)).toThrow(BusinessRuleError);
    expect(() => validarComentarioTransicion('EN_PROCESO', 'PENDIENTE_INFO', '  ')).toThrow(BusinessRuleError);
    expect(() => validarComentarioTransicion('EN_PROCESO', 'PENDIENTE_INFO', 'Indique el horario de acceso')).not.toThrow();
    expect(() => validarComentarioTransicion('REGISTRADA', 'CANCELADA', undefined)).toThrow(BusinessRuleError);
    expect(() => validarComentarioTransicion('REGISTRADA', 'CANCELADA', 'Ya no se necesita')).not.toThrow();
    expect(() => validarComentarioTransicion('RESUELTA', 'EN_PROCESO', undefined)).toThrow(BusinessRuleError);
    expect(() => validarComentarioTransicion('RESUELTA', 'EN_PROCESO', 'La solución no funcionó')).not.toThrow();
    // Transiciones que no lo requieren.
    expect(() => validarComentarioTransicion('PENDIENTE_INFO', 'EN_PROCESO', undefined)).not.toThrow();
    expect(() => validarComentarioTransicion('ASIGNADA', 'EN_PROCESO', undefined)).not.toThrow();
  });

  it('el técnico asignado puede pedir más detalles estando ASIGNADA o EN_PROCESO, pero un técnico ajeno no', () => {
    expect(() => validarTransicion(tecnico, solicitud, 'PENDIENTE_INFO')).not.toThrow();
    expect(transicionesPermitidas(tecnico, { ...solicitud, estado: 'EN_PROCESO' })).toContain('PENDIENTE_INFO');
    expect(transicionesPermitidas({ ...tecnico, tecnicoId: 99 }, solicitud)).toEqual([]);
    expect(() => validarTransicion({ ...tecnico, tecnicoId: 99 }, solicitud, 'PENDIENTE_INFO')).toThrow(ForbiddenError);
  });

  it('adjuntar es solo del cliente dueño: técnico, coordinador y admin no pueden, aunque vean la solicitud', () => {
    expect(puedeAdjuntar(cliente, solicitud)).toBe(true);
    expect(puedeAdjuntar({ ...cliente, clienteId: 9 }, solicitud)).toBe(false);
    expect(puedeAdjuntar(tecnico, solicitud)).toBe(false);
    expect(puedeAdjuntar(admin, solicitud)).toBe(false);
    expect(puedeAdjuntar({ ...admin, rol: 'COORDINADOR' }, solicitud)).toBe(false);
    // y el cliente tampoco en un estado final
    expect(puedeAdjuntar(cliente, { ...solicitud, estado: 'CERRADA' })).toBe(false);
    expect(puedeAdjuntar(cliente, { ...solicitud, estado: 'CANCELADA' })).toBe(false);
  });
});
