import type { AuthUser } from '../../../shared/domain/auth-user.js';
import { ForbiddenError, ValidationError } from '../../../shared/domain/errors.js';
import type { DatosCrudos, FiltroIndicadores, Indicadores } from '../domain/indicadores.types.js';

export const DIAS_POR_DEFECTO = 30;
export const MAX_DIAS_RANGO = 366;
const MS_DIA = 86_400_000;

export interface ConsultaIndicadores {
  desde?: string;
  hasta?: string;
  categoriaId?: number;
  prioridadId?: number;
  clienteId?: number;
  tecnicoId?: number;
}

/** Fecha calendario (YYYY-MM-DD) de un instante en la zona horaria dada. */
export function fechaEnZona(ahora: Date, zona: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ahora);
}

const aMs = (fecha: string) => Date.parse(`${fecha}T00:00:00Z`);
const deMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function sumarDias(fecha: string, dias: number): string {
  return deMs(aMs(fecha) + dias * MS_DIA);
}

export function diasEntre(desde: string, hasta: string): number {
  return Math.round((aMs(hasta) - aMs(desde)) / MS_DIA) + 1;
}

/**
 * Resuelve los filtros efectivos:
 * - período por defecto: los últimos 30 días hasta hoy (inclusive);
 * - CLIENTE solo ve su empresa y TECNICO solo sus solicitudes, ignorando cualquier filtro enviado;
 * - ADMIN y COORDINADOR ven todo y pueden filtrar por cliente o técnico.
 */
export function resolverFiltros(consulta: ConsultaIndicadores, user: AuthUser, ahora: Date, zonaHoraria: string, umbralPorVencerPct: number): FiltroIndicadores {
  const hasta = consulta.hasta ?? fechaEnZona(ahora, zonaHoraria);
  const desde = consulta.desde ?? sumarDias(hasta, -(DIAS_POR_DEFECTO - 1));
  if (desde > hasta) throw ValidationError.campo('desde', 'La fecha inicial no puede ser posterior a la final');
  if (diasEntre(desde, hasta) > MAX_DIAS_RANGO) throw ValidationError.campo('desde', `El período no puede superar ${MAX_DIAS_RANGO} días`);

  let clienteId = consulta.clienteId;
  let tecnicoId = consulta.tecnicoId;
  if (user.rol === 'CLIENTE') {
    if (user.clienteId === null) throw new ForbiddenError();
    clienteId = user.clienteId;
    tecnicoId = undefined;
  } else if (user.rol === 'TECNICO') {
    if (user.tecnicoId === null) throw new ForbiddenError();
    tecnicoId = user.tecnicoId;
    clienteId = undefined;
  }
  return { desde, hasta, categoriaId: consulta.categoriaId, prioridadId: consulta.prioridadId, clienteId, tecnicoId, zonaHoraria, umbralPorVencerPct };
}

/** La carga por técnico solo la ve el equipo de gestión (no expone nombres a clientes ni a otros técnicos). */
export const puedeVerCarga = (user: AuthUser): boolean => user.rol === 'ADMIN' || user.rol === 'COORDINADOR';

const redondear1 = (n: number) => Math.round(n * 10) / 10;

/** Un día por cada fecha del rango, con 0 cuando no hubo movimiento (la gráfica no queda con huecos). */
export function completarEvolucion(
  desde: string,
  hasta: string,
  creadas: { fecha: string; total: number }[],
  resueltas: { fecha: string; total: number }[],
): { fecha: string; creadas: number; resueltas: number }[] {
  const c = new Map(creadas.map((f) => [f.fecha, f.total]));
  const r = new Map(resueltas.map((f) => [f.fecha, f.total]));
  const dias = diasEntre(desde, hasta);
  return Array.from({ length: dias }, (_, i) => {
    const fecha = sumarDias(desde, i);
    return { fecha, creadas: c.get(fecha) ?? 0, resueltas: r.get(fecha) ?? 0 };
  });
}

/** Promedio ponderado por cantidad de solicitudes; null si no hubo ninguna resuelta. */
export function promedioGlobal(tiempos: { horas: number; total: number }[]): number | null {
  const n = tiempos.reduce((a, t) => a + t.total, 0);
  if (n === 0) return null;
  return redondear1(tiempos.reduce((a, t) => a + t.horas * t.total, 0) / n);
}

/** Porcentaje entero de solicitudes terminadas dentro de plazo; null si no hubo ninguna terminada. */
export function porcentajeCumplimiento(aTiempo: number, fueraDePlazo: number): number | null {
  const total = aTiempo + fueraDePlazo;
  return total === 0 ? null : redondear1((aTiempo / total) * 100);
}

export function armarIndicadores(filtro: FiltroIndicadores, d: DatosCrudos, conCarga: boolean): Indicadores {
  const de = (codigo: string) => d.porEstado.find((e) => e.codigo === codigo)?.total ?? 0;
  const total = d.porEstado.reduce((a, e) => a + e.total, 0);
  return {
    filtros: {
      desde: filtro.desde,
      hasta: filtro.hasta,
      categoria_id: filtro.categoriaId ?? null,
      prioridad_id: filtro.prioridadId ?? null,
      cliente_id: filtro.clienteId ?? null,
      tecnico_id: filtro.tecnicoId ?? null,
    },
    resumen: {
      total,
      abiertas: d.abiertas,
      resueltas: de('RESUELTA'),
      cerradas: de('CERRADA'),
      canceladas: de('CANCELADA'),
    },
    porEstado: d.porEstado,
    porPrioridad: d.porPrioridad,
    cargaPorTecnico: conCarga ? d.cargaPorTecnico : [],
    tiempoResolucion: {
      global: promedioGlobal(d.tiempos),
      porPrioridad: d.tiempos.map(({ codigo, nombre, horas }) => ({ codigo, nombre, horas: redondear1(horas) })),
    },
    cumplimiento: { aTiempo: d.aTiempo, fueraDePlazo: d.fueraDePlazo, porcentaje: porcentajeCumplimiento(d.aTiempo, d.fueraDePlazo) },
    vencimientos: { vencidas: d.vencidas, por_vencer: d.porVencer, abiertas: d.abiertas },
    evolucion: completarEvolucion(filtro.desde, filtro.hasta, d.creadasPorDia, d.resueltasPorDia),
  };
}
