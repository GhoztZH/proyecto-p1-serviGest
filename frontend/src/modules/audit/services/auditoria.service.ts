import { api, limpiarParams } from '../../../shared/api/client.js';
import type { Pagina } from '../../../shared/types/api.js';

/** Registro de auditoría: contrato `RegistroAuditoria` (docs/api/openapi.yaml). */
export interface RegistroAuditoria {
  id: number;
  usuario_id: number | null;
  usuario_nombre: string | null;
  usuario_email: string | null;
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
  accion?: string;
  desde?: string;
  hasta?: string;
}

/** Nombre sugerido por el servidor en `Content-Disposition`, o uno por defecto. */
export function nombreDeDescarga(disposicion: string | undefined, porDefecto: string): string {
  return /filename="([^"]+)"/.exec(disposicion ?? '')?.[1] ?? porDefecto;
}

export const auditoriaService = {
  listar: (filtro: FiltroAuditoria) =>
    api.get<Pagina<RegistroAuditoria>>('/auditoria', { params: limpiarParams({ ...filtro }) }).then((r) => r.data),

  /** Descarga el Excel con los mismos filtros del listado (sin paginar). */
  exportar: async (filtro: Omit<FiltroAuditoria, 'page' | 'limit'>) => {
    const r = await api.get<Blob>('/auditoria/exportar', { params: limpiarParams({ ...filtro }), responseType: 'blob' });
    const url = URL.createObjectURL(r.data);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombreDeDescarga(r.headers['content-disposition'] as string | undefined, 'auditoria.xlsx');
    enlace.click();
    URL.revokeObjectURL(url);
    return { truncada: r.headers['x-exportacion-truncada'] === 'true', filas: Number(r.headers['x-filas-exportadas'] ?? 0) };
  },
};
