/** Registro de la tabla `auditoria` tal como lo expone la API. */
export interface RegistroAuditoriaVista {
  id: number;
  usuario_id: number | null;
  usuario_nombre: string | null;
  usuario_email: string | null;
  entidad: string;
  entidad_id: string | null;
  accion: string;
  datos_antes: unknown;
  datos_despues: unknown;
  ip: string | null;
  fecha: Date;
}

export interface FiltroAuditoria {
  entidad?: string;
  accion?: string;
  usuarioId?: number;
  /** Fechas calendario (YYYY-MM-DD) en la zona horaria del negocio, ambas inclusivas. */
  desde?: string;
  hasta?: string;
  zonaHoraria: string;
}

export interface AuditoriaRepository {
  listar(filtro: FiltroAuditoria, limit: number, offset: number): Promise<{ data: RegistroAuditoriaVista[]; total: number }>;
  /** Hasta `max` registros, del más reciente al más antiguo. */
  exportar(filtro: FiltroAuditoria, max: number): Promise<RegistroAuditoriaVista[]>;
}
