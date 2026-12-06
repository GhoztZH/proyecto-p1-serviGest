import { useEffect, useState } from 'react';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import { dashboardService, type FiltroIndicadores, type Indicadores } from '../services/dashboard.service.js';

/** Carga los indicadores y los recarga al cambiar el período; descarta respuestas de peticiones viejas. */
export function useIndicadores(filtro: FiltroIndicadores) {
  const [datos, setDatos] = useState<Indicadores | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const { desde, hasta } = filtro;

  useEffect(() => {
    let cancelado = false;
    setCargando(true);
    setError(null);
    dashboardService
      .indicadores({ desde, hasta })
      .then((d) => { if (!cancelado) setDatos(d); })
      .catch((err) => { if (!cancelado) setError(mensajeDeError(err, 'No se pudieron cargar los indicadores')); })
      .finally(() => { if (!cancelado) setCargando(false); });
    return () => { cancelado = true; };
  }, [desde, hasta]);

  return { datos, error, cargando };
}
