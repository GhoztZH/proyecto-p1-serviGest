import type { AuthUser } from '../../src/shared/domain/auth-user.js';

export const admin: AuthUser = { id: 1, email: 'admin@example.test', nombre: 'Admin', rol: 'ADMIN', clienteId: null, tecnicoId: null };
export const coordinador: AuthUser = { id: 2, email: 'coord@example.test', nombre: 'Coord', rol: 'COORDINADOR', clienteId: null, tecnicoId: null };
export const tecnico: AuthUser = { id: 11, email: 'tec@example.test', nombre: 'Carlos', rol: 'TECNICO', clienteId: null, tecnicoId: 4 };
export const cliente: AuthUser = { id: 30, email: 'cli@example.test', nombre: 'Cliente', rol: 'CLIENTE', clienteId: 7, tecnicoId: null };
