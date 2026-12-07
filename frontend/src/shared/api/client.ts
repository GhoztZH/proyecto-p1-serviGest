import axios from 'axios';
import { cargaGlobal } from './cargaGlobal.js';
import { guardarAvisoSesion } from '../utils/avisoSesion.js';
import { esRutaPublica, rutaLoginGuardada } from '../utils/rutasAcceso.js';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Petición en segundo plano: no activa la barra de progreso global (p. ej. el contador de notificaciones). */
    silencioso?: boolean;
    /** Uso interno: la petición ya se contó en la barra de progreso. */
    _contada?: boolean;
  }
}

/**
 * Cliente HTTP unificado para consumir la API de ODÍN.
 * - Base URL: '/api' (redirigida en desarrollo por Vite hacia http://localhost:3000)
 * - Inyecta automáticamente el token Bearer si existe en localStorage
 */
export const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor para inyectar el token JWT en cada petición
api.interceptors.request.use((config) => {
  if (!config.silencioso) {
    config._contada = true;
    cargaGlobal.iniciar();
  }
  const token = localStorage.getItem('token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Interceptor de respuesta para manejar sesiones expiradas (401)
api.interceptors.response.use(
  (response) => {
    if (response.config._contada) cargaGlobal.terminar();
    return response;
  },
  (error) => {
    if (error.config?._contada) cargaGlobal.terminar();
    if (error.response?.status === 401) {
      // Solo si había una sesión abierta (un login fallido también es 401 y no debe dejar aviso).
      const habiaSesion = localStorage.getItem('token') !== null;
      const motivo = error.response?.data?.error?.message as string | undefined;
      if (habiaSesion && motivo) guardarAvisoSesion(motivo);
      // Se lee antes de borrar la sesión: el cliente vuelve a su página de acceso, el equipo al login interno.
      const destino = rutaLoginGuardada();
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      // En una pantalla de acceso el 401 es un intento fallido: se queda ahí y muestra el error.
      if (typeof window !== 'undefined' && !esRutaPublica(window.location.pathname)) {
        window.location.href = destino;
      }
    }
    return Promise.reject(error);
  },
);

/** Limpia parámetros query vacíos o nulos antes de enviarlos en GET. */
export function limpiarParams(params: Record<string, unknown>): Record<string, unknown> {
  const limpio: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== '' && v !== null && v !== undefined) limpio[k] = v;
  }
  return limpio;
}
