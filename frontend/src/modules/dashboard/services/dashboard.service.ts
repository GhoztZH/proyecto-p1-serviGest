import { api, limpiarParams } from '../../../shared/api/client.js';

/** Contrato `Indicadores` de GET /api/dashboard/indicadores (docs/api/openapi.yaml). */
export interface Indicadores {
  filtros: { desde: string; hasta: string; categoria_id: number | null; prioridad_id: number | null; cliente_id: number | null; tecnico_id: number | null };
  resumen: { total: number; abiertas: number; resueltas: number; cerradas: number; canceladas: number };
  porEstado: { codigo: string; nombre: string; total: number }[];
  porPrioridad: { codigo: string; nombre: string; total: number }[];
  cargaPorTecnico: { nombre: string; activas: number; maximo: number; resueltas: number }[];
  tiempoResolucion: { global: number | null; porPrioridad: { codigo: string; nombre: string; horas: number }[] };
  cumplimiento: { aTiempo: number; fueraDePlazo: number; porcentaje: number | null };
  vencimientos: { vencidas: number; por_vencer: number; abiertas: number };
  evolucion: { fecha: string; creadas: number; resueltas: number }[];
}

export interface FiltroIndicadores {
  desde?: string;
  hasta?: string;
  categoria_id?: number;
  prioridad_id?: number;
  cliente_id?: number;
  tecnico_id?: number;
}

export const dashboardService = {
  indicadores: (filtro: FiltroIndicadores = {}) =>
    api.get<Indicadores>('/dashboard/indicadores', { params: limpiarParams({ ...filtro }) }).then((r) => r.data),
};

/** Fecha local YYYY-MM-DD de hace `dias - 1` días (período inclusivo de `dias` días que termina hoy). */
export function rangoUltimosDias(dias: number, hoy = new Date()): { desde: string; hasta: string } {
  const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const inicio = new Date(hoy);
  inicio.setDate(inicio.getDate() - (dias - 1));
  return { desde: fmt(inicio), hasta: fmt(hoy) };
}
