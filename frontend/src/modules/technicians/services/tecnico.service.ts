import { api, limpiarParams } from '../../../shared/api/client.js';
import type { Pagina } from '../../../shared/types/api.js';
import type { FiltroTecnicos, Tecnico, TecnicoCambios, TecnicoNuevo } from '../types/tecnico.types.js';

const datos = <T>(r: { data: T }) => r.data;

export const tecnicoService = {
  listar: (filtro: FiltroTecnicos) =>
    api.get<Pagina<Tecnico>>('/tecnicos', { params: limpiarParams(filtro as Record<string, unknown>) }).then(datos),
  obtener: (id: number) => api.get<Tecnico>(`/tecnicos/${id}`).then(datos),
  crear: (d: TecnicoNuevo) => api.post<Tecnico>('/tecnicos', d).then(datos),
  actualizar: (id: number, d: TecnicoCambios) => api.put<Tecnico>(`/tecnicos/${id}`, d).then(datos),
  eliminar: (id: number) => api.delete(`/tecnicos/${id}`).then(() => undefined),
  cambiarMiDisponibilidad: (disponible: boolean) =>
    api.patch<Tecnico>('/tecnicos/me/disponibilidad', { disponible }).then(datos),
};
