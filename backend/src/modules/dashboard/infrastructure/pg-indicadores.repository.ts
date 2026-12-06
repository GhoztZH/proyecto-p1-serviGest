import type { Database } from '../../../shared/db/database.js';
import { ESTADOS_CARGA, sqlLista } from '../../../shared/domain/estados.js';
import { SQL_ABIERTA, SQL_VENCIDA, sqlPorVencer } from '../../requests/infrastructure/persistence/plazo.sql.js';
import type { DatosCrudos, FiltroIndicadores, IndicadoresRepository } from '../domain/indicadores.types.js';

type CampoFecha = 's.created_at' | 's.fecha_resolucion';

/**
 * Condiciones sobre `s` (solicitudes), siempre parametrizadas.
 * `campoFecha` indica por cuál fecha se acota el período; `null` lo omite.
 */
export function condicionesIndicadores(f: FiltroIndicadores, campoFecha: CampoFecha | null): { sql: string; params: unknown[] } {
  const params: unknown[] = [];
  const param = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };
  const c: string[] = [];
  if (campoFecha) {
    const zona = param(f.zonaHoraria);
    c.push(`(${campoFecha} AT TIME ZONE ${zona})::date >= ${param(f.desde)}::date`);
    c.push(`(${campoFecha} AT TIME ZONE ${zona})::date <= ${param(f.hasta)}::date`);
  }
  if (f.categoriaId !== undefined) c.push(`s.categoria_id = ${param(f.categoriaId)}`);
  if (f.prioridadId !== undefined) c.push(`s.prioridad_id = ${param(f.prioridadId)}`);
  if (f.clienteId !== undefined) c.push(`s.cliente_id = ${param(f.clienteId)}`);
  if (f.tecnicoId !== undefined) c.push(`s.tecnico_id = ${param(f.tecnicoId)}`);
  return { sql: c.length ? c.join(' AND ') : 'TRUE', params };
}

const FINALIZADAS = `e.codigo IN ('RESUELTA', 'CERRADA')`;

export class PgIndicadoresRepository implements IndicadoresRepository {
  constructor(private readonly db: Database) {}

  async consultar(f: FiltroIndicadores): Promise<DatosCrudos> {
    const periodo = condicionesIndicadores(f, 's.created_at');
    const resolucion = condicionesIndicadores(f, 's.fecha_resolucion');

    const [porEstado, porPrioridad, cargaPorTecnico, tiempos, cumpl, venc, creadas, resueltas] = await Promise.all([
      this.db.query<{ codigo: string; nombre: string; total: number }>(
        `SELECT e.codigo, e.nombre, COUNT(s.id)::int AS total
           FROM estados e LEFT JOIN solicitudes s ON s.estado_id = e.id AND ${periodo.sql}
          GROUP BY e.id ORDER BY e.orden`,
        periodo.params,
      ),
      this.db.query<{ codigo: string; nombre: string; total: number }>(
        `SELECT p.codigo, p.nombre, COUNT(s.id)::int AS total
           FROM prioridades p LEFT JOIN solicitudes s ON s.prioridad_id = p.id AND ${periodo.sql}
          GROUP BY p.id ORDER BY p.orden`,
        periodo.params,
      ),
      this.cargaPorTecnico(f, periodo),
      this.db.query<{ codigo: string; nombre: string; horas: number; total: number }>(
        `SELECT p.codigo, p.nombre, COUNT(*)::int AS total,
                COALESCE(AVG(EXTRACT(EPOCH FROM (s.fecha_resolucion - s.created_at)) / 3600), 0)::float AS horas
           FROM solicitudes s JOIN prioridades p ON p.id = s.prioridad_id
          WHERE s.fecha_resolucion IS NOT NULL AND ${periodo.sql}
          GROUP BY p.id ORDER BY p.orden`,
        periodo.params,
      ),
      this.db.one<{ a_tiempo: number; fuera: number }>(
        `SELECT COUNT(*) FILTER (WHERE COALESCE(s.fecha_resolucion, s.fecha_cierre, NOW()) <= s.fecha_limite)::int AS a_tiempo,
                COUNT(*) FILTER (WHERE COALESCE(s.fecha_resolucion, s.fecha_cierre, NOW()) > s.fecha_limite)::int AS fuera
           FROM solicitudes s JOIN estados e ON e.id = s.estado_id
          WHERE ${FINALIZADAS} AND ${periodo.sql}`,
        periodo.params,
      ),
      this.db.one<{ abiertas: number; vencidas: number; por_vencer: number }>(
        `SELECT COUNT(*) FILTER (WHERE ${SQL_ABIERTA})::int AS abiertas,
                COUNT(*) FILTER (WHERE ${SQL_VENCIDA})::int AS vencidas,
                COUNT(*) FILTER (WHERE ${sqlPorVencer(`$${periodo.params.length + 1}`)})::int AS por_vencer
           FROM solicitudes s JOIN estados e ON e.id = s.estado_id JOIN prioridades p ON p.id = s.prioridad_id
          WHERE ${periodo.sql}`,
        [...periodo.params, f.umbralPorVencerPct],
      ),
      this.db.query<{ fecha: string; total: number }>(
        `SELECT (s.created_at AT TIME ZONE $${periodo.params.length + 1})::date::text AS fecha, COUNT(*)::int AS total
           FROM solicitudes s WHERE ${periodo.sql} GROUP BY 1`,
        [...periodo.params, f.zonaHoraria],
      ),
      this.db.query<{ fecha: string; total: number }>(
        `SELECT (s.fecha_resolucion AT TIME ZONE $${resolucion.params.length + 1})::date::text AS fecha, COUNT(*)::int AS total
           FROM solicitudes s WHERE s.fecha_resolucion IS NOT NULL AND ${resolucion.sql} GROUP BY 1`,
        [...resolucion.params, f.zonaHoraria],
      ),
    ]);

    return {
      porEstado,
      porPrioridad,
      cargaPorTecnico,
      tiempos,
      aTiempo: cumpl?.a_tiempo ?? 0,
      fueraDePlazo: cumpl?.fuera ?? 0,
      abiertas: venc?.abiertas ?? 0,
      vencidas: venc?.vencidas ?? 0,
      porVencer: venc?.por_vencer ?? 0,
      creadasPorDia: creadas,
      resueltasPorDia: resueltas,
    };
  }

  /** `activas` es la carga actual del técnico (no depende del período); `resueltas` sí. */
  private cargaPorTecnico(f: FiltroIndicadores, periodo: { sql: string; params: unknown[] }) {
    const params = [...periodo.params];
    let filtroTecnico = '';
    if (f.tecnicoId !== undefined) {
      params.push(f.tecnicoId);
      filtroTecnico = `AND t.id = $${params.length}`;
    }
    return this.db.query<{ nombre: string; activas: number; maximo: number; resueltas: number }>(
      `SELECT u.nombre, t.max_solicitudes_activas::int AS maximo,
              COUNT(s.id) FILTER (WHERE e.codigo IN (${sqlLista(ESTADOS_CARGA)}))::int AS activas,
              COUNT(s.id) FILTER (WHERE ${FINALIZADAS} AND ${periodo.sql})::int AS resueltas
         FROM tecnicos t
         JOIN usuarios u ON u.id = t.usuario_id
         LEFT JOIN solicitudes s ON s.tecnico_id = t.id
         LEFT JOIN estados e ON e.id = s.estado_id
        WHERE t.activo ${filtroTecnico}
        GROUP BY t.id, u.nombre ORDER BY u.nombre`,
      params,
    );
  }
}
