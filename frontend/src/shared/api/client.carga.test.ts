import { beforeEach, describe, expect, it } from 'vitest';
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { api } from './client.js';
import { cargaGlobal } from './cargaGlobal.js';

/** Adaptador falso: registra cuántas peticiones había en curso mientras se atendía y responde 200 o el estado indicado. */
function adaptador(estado = 200, activas: number[] = []): AxiosAdapter {
  return async (config: InternalAxiosRequestConfig) => {
    let n = 0;
    const un = cargaGlobal.suscribir(() => void 0);
    un();
    n = cargaGlobal.hayActividad() ? 1 : 0;
    activas.push(n);
    const respuesta = { data: {}, status: estado, statusText: '', headers: {}, config };
    if (estado >= 400) throw Object.assign(new Error('fallo'), { config, response: respuesta, isAxiosError: true });
    return respuesta;
  };
}

describe('el cliente HTTP alimenta la barra de progreso global', () => {
  beforeEach(() => {
    cargaGlobal.reiniciar();
    localStorage.clear();
  });

  it('cuenta una petición normal mientras está en curso y la descuenta al responder', async () => {
    const activas: number[] = [];
    await api.get('/solicitudes', { adapter: adaptador(200, activas) });
    expect(activas).toEqual([1]);
    expect(cargaGlobal.hayActividad()).toBe(false);
  });

  it('también la descuenta cuando la petición falla (no deja la barra encendida)', async () => {
    await expect(api.get('/solicitudes', { adapter: adaptador(500) })).rejects.toBeTruthy();
    expect(cargaGlobal.hayActividad()).toBe(false);
  });

  it('una petición silenciosa (segundo plano) no activa la barra', async () => {
    const activas: number[] = [];
    await api.get('/notificaciones', { silencioso: true, adapter: adaptador(200, activas) });
    expect(activas).toEqual([0]);
    expect(cargaGlobal.hayActividad()).toBe(false);
  });
});
