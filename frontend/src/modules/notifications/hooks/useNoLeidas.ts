import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { contarNoLeidas } from '../services/notificacion.service.js';

export const INTERVALO_MS = 60_000;

/**
 * Contador de notificaciones sin leer para la campana: al navegar y cada minuto. Un fallo no molesta al usuario.
 * `refrescar` permite actualizarlo al momento (p. ej. tras marcar avisos como leídos en el panel).
 */
export function useNoLeidas(activo = true): { noLeidas: number; refrescar: () => void } {
  const [noLeidas, setNoLeidas] = useState(0);
  const { pathname } = useLocation();

  const refrescar = useCallback(() => {
    contarNoLeidas().then(setNoLeidas).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!activo) return;
    refrescar();
  }, [activo, pathname, refrescar]);

  useEffect(() => {
    if (!activo) return;
    const id = setInterval(refrescar, INTERVALO_MS);
    return () => clearInterval(id);
  }, [activo, refrescar]);

  return { noLeidas, refrescar };
}
