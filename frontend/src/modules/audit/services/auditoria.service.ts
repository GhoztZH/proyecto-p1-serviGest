import { api, limpiarParams } from '../../../shared/api/client.js';
import type { Pagina } from '../../../shared/types/api.js';

/** Registro de auditoría (tabla `auditoria`). El nombre del usuario es opcional según lo que devuelva la API. */
export interface RegistroAuditoria {
  id: number;
  usuario_id: number | null;
  usuario_nombre?: string | null;
  entidad: string;
  entidad_id: string | null;
  accion: string;
  datos_antes: Record<string, unknown> | null;
  datos_despues: Record<string, unknown> | null;
  ip: string | null;
  fecha: string;
}

export interface FiltroAuditoria {
  page?: number;
  limit?: number;
  entidad?: string;
  usuario_id?: number | '';
}

export const auditoriaService = {
  listar: (filtro: FiltroAuditoria) =>
    api.get<Pagina<RegistroAuditoria>>('/auditoria', { params: limpiarParams(filtro as Record<string, unknown>) }).then((r) => r.data),
};
