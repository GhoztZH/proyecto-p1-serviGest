import type { AuditLogger } from '../../../shared/application/ports.js';
import { pagina, offsetDe, type Pagina, type Paginacion } from '../../../shared/application/pagination.js';
import type { AuthUser } from '../../../shared/domain/auth-user.js';
import { ValidationError } from '../../../shared/domain/errors.js';
import type { AuditoriaRepository, FiltroAuditoria, RegistroAuditoriaVista } from '../domain/auditoria.types.js';

/** Tope de filas de una exportación: evita volcar toda la tabla en memoria. */
export const MAX_FILAS_EXPORTACION = 10_000;

export type FiltroEntrada = Omit<FiltroAuditoria, 'zonaHoraria'>;

/** Rechaza un rango de fechas invertido antes de consultar la base. */
export function validarRango(filtro: FiltroEntrada): void {
  if (filtro.desde && filtro.hasta && filtro.desde > filtro.hasta) {
    throw ValidationError.campo('desde', 'La fecha inicial no puede ser posterior a la final');
  }
}

export class AuditoriaService {
  constructor(
    private readonly repo: AuditoriaRepository,
    private readonly audit: AuditLogger,
    private readonly zonaHoraria: string,
  ) {}

  async listar(filtro: FiltroEntrada, paginacion: Paginacion): Promise<Pagina<RegistroAuditoriaVista>> {
    validarRango(filtro);
    const { data, total } = await this.repo.listar({ ...filtro, zonaHoraria: this.zonaHoraria }, paginacion.limit, offsetDe(paginacion));
    return pagina(data, total, paginacion);
  }

  /** Devuelve los registros a exportar y deja constancia de la exportación en la propia auditoría. */
  async paraExportar(filtro: FiltroEntrada, actor: AuthUser, ip: string | null): Promise<{ registros: RegistroAuditoriaVista[]; truncado: boolean }> {
    validarRango(filtro);
    // Se pide una fila de más para saber si el resultado se recortó.
    const filas = await this.repo.exportar({ ...filtro, zonaHoraria: this.zonaHoraria }, MAX_FILAS_EXPORTACION + 1);
    const truncado = filas.length > MAX_FILAS_EXPORTACION;
    const registros = truncado ? filas.slice(0, MAX_FILAS_EXPORTACION) : filas;
    await this.audit.registrar({
      usuarioId: actor.id,
      entidad: 'auditoria',
      accion: 'EXPORTAR',
      despues: { filtro, filas: registros.length, truncado },
      ip,
    });
    return { registros, truncado };
  }
}
