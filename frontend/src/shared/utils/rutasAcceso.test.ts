import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { esRutaPublica, recordarRol, rutaLoginGuardada, rutaLoginPara } from './rutasAcceso.js';

describe('rutaLoginPara', () => {
  it('el cliente vuelve a su página de acceso y el equipo al login interno', () => {
    expect(rutaLoginPara('CLIENTE')).toBe('/login/clientes');
    for (const rol of ['ADMIN', 'COORDINADOR', 'TECNICO', null, undefined, '']) expect(rutaLoginPara(rol)).toBe('/login');
  });
});

describe('esRutaPublica', () => {
  it('reconoce las pantallas de acceso (con o sin "/" final) y no las internas', () => {
    for (const r of ['/login', '/login/clientes', '/login/clientes/', '/recuperar', '/restablecer']) expect(esRutaPublica(r), r).toBe(true);
    for (const r of ['/', '/requests', '/dashboard', '/login/otra', '/profile']) expect(esRutaPublica(r), r).toBe(false);
  });
});

describe('rutaLoginGuardada', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('si el usuario ya se borró (varias peticiones a la vez), usa el último rol recordado en la pestaña', () => {
    expect(rutaLoginGuardada()).toBe('/login');
    recordarRol('CLIENTE');
    expect(rutaLoginGuardada()).toBe('/login/clientes');
    recordarRol('TECNICO');
    expect(rutaLoginGuardada()).toBe('/login');
  });

  it('usa el rol del usuario guardado; sin usuario o con datos dañados, /login', () => {
    expect(rutaLoginGuardada()).toBe('/login');
    localStorage.setItem('user', JSON.stringify({ rol: 'CLIENTE' }));
    expect(rutaLoginGuardada()).toBe('/login/clientes');
    localStorage.setItem('user', JSON.stringify({ rol: 'ADMIN' }));
    expect(rutaLoginGuardada()).toBe('/login');
    localStorage.setItem('user', '{no es json');
    expect(rutaLoginGuardada()).toBe('/login');
  });
});

describe('interceptor 401', () => {
  const original = window.location;
  let asignado: string | null;

  beforeEach(() => {
    localStorage.clear();
    asignado = null;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        pathname: '/requests',
        set href(v: string) {
          asignado = v;
        },
      },
    });
    vi.resetModules();
  });
  afterEach(() => Object.defineProperty(window, 'location', { configurable: true, value: original }));

  async function disparar401(pathname: string) {
    (window.location as { pathname: string }).pathname = pathname;
    const { api } = await import('../api/client.js');
    const manejador = (api.interceptors.response as unknown as { handlers: { rejected: (e: unknown) => Promise<never> }[] }).handlers[0]!.rejected;
    await manejador({ response: { status: 401, data: { error: { message: 'Tu contraseña cambió. Inicia sesión de nuevo' } } } }).catch(() => undefined);
  }

  it('sesión vencida de un cliente → su página de acceso, limpiando la sesión', async () => {
    localStorage.setItem('token', 't');
    localStorage.setItem('user', JSON.stringify({ rol: 'CLIENTE' }));
    sessionStorage.setItem('rolSesion', 'CLIENTE');
    await disparar401('/requests');
    await disparar401('/requests'); // segunda petición paralela: el usuario ya no está guardado
    expect(asignado).toBe('/login/clientes');
    expect(localStorage.getItem('token')).toBeNull();
    expect(sessionStorage.getItem('avisoLogin')).toMatch(/contraseña cambió/);
  });

  it('sesión vencida del equipo → /login', async () => {
    localStorage.setItem('token', 't');
    localStorage.setItem('user', JSON.stringify({ rol: 'ADMIN' }));
    await disparar401('/users');
    expect(asignado).toBe('/login');
  });

  it('un intento fallido en /login/clientes NO redirige (se queda para mostrar el error)', async () => {
    await disparar401('/login/clientes');
    expect(asignado).toBeNull();
  });

  it('un intento fallido en /login tampoco redirige', async () => {
    await disparar401('/login');
    expect(asignado).toBeNull();
  });
});
