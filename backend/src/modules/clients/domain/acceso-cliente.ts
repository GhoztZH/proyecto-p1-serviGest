import { esGestion, type AuthUser } from '../../../shared/domain/auth-user.js';

/** ADMIN y COORDINADOR ven cualquier cliente; un CLIENTE solo el suyo. */
export function puedeVerCliente(usuario: AuthUser, clienteId: number): boolean {
  if (esGestion(usuario)) return true;
  return usuario.rol === 'CLIENTE' && usuario.clienteId === clienteId;
}
