import type { Rol } from '../types/api.js';

/** Pantallas públicas de acceso: aquí un 401 es un intento fallido, no una sesión vencida. */
export const RUTAS_PUBLICAS = ['/login', '/login/clientes', '/recuperar', '/restablecer'];

export const esRutaPublica = (pathname: string): boolean => RUTAS_PUBLICAS.includes(pathname.replace(/\/+$/, '') || '/');

/** El cliente entra por su propia página; el equipo interno (admin, coordinador, técnico) por /login. */
export function rutaLoginPara(rol?: Rol | string | null): string {
  return rol === 'CLIENTE' ? '/login/clientes' : '/login';
}

const CLAVE_ROL = 'rolSesion';

/**
 * Recuerda el rol de la última sesión en esta pestaña (sessionStorage). No se borra al cerrar sesión:
 * así, aunque la sesión ya se haya limpiado (cierre manual, token vencido, varias peticiones fallando
 * a la vez), el cliente vuelve a SU página de acceso y no al login del equipo.
 */
export function recordarRol(rol: string | null | undefined): void {
  try {
    if (rol) sessionStorage.setItem(CLAVE_ROL, rol);
  } catch {
    /* almacenamiento no disponible */
  }
}

/** Ruta de acceso para quien está saliendo: por el usuario guardado o, si ya se borró, por el último rol recordado. */
export function rutaLoginGuardada(): string {
  try {
    const guardado = localStorage.getItem('user');
    const rol = guardado ? (JSON.parse(guardado) as { rol?: string }).rol : null;
    return rutaLoginPara(rol ?? sessionStorage.getItem(CLAVE_ROL));
  } catch {
    return rutaLoginPara(sessionStorage.getItem(CLAVE_ROL));
  }
}
