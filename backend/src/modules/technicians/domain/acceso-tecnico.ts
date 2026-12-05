import { esGestion, type AuthUser } from '../../../shared/domain/auth-user.js';

/** ADMIN y COORDINADOR ven cualquier ficha; el técnico solo la suya. */
export function puedeVerTecnico(usuario: AuthUser, tecnicoId: number): boolean {
  if (esGestion(usuario)) return true;
  return usuario.rol === 'TECNICO' && usuario.tecnicoId === tecnicoId;
}
