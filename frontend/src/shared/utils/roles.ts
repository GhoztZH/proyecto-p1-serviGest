import type { Rol } from '../types/api.js';

/** Nombre visible de cada rol. */
export const NOMBRE_ROL: Record<Rol, string> = {
  ADMIN: 'Administrador',
  COORDINADOR: 'Coordinador',
  TECNICO: 'Técnico',
  CLIENTE: 'Cliente',
};

/** Valor de `data-role` en <html> para cada rol (define --color-accent*). */
export const ATRIBUTO_ROL: Record<Rol, string> = {
  ADMIN: 'admin',
  COORDINADOR: 'coordinador',
  TECNICO: 'tecnico',
  CLIENTE: 'cliente',
};
