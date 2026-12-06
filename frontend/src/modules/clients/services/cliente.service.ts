import { api, limpiarParams } from '../../../shared/api/client.js';
import type { Pagina } from '../../../shared/types/api.js';
import type { Cliente, ClienteCambios, ClienteConSedes, ClienteNuevo, Sede, SedeDatos } from '../types/cliente.types.js';

const datos = <T>(r: { data: T }) => r.data;

export const clienteService = {
  listar: (filtro: { page?: number; limit?: number; q?: string; activo?: boolean | '' }) =>
    api.get<Pagina<Cliente>>('/clientes', { params: limpiarParams(filtro) }).then(datos),
  obtener: (id: number) => api.get<ClienteConSedes>(`/clientes/${id}`).then(datos),
  crear: (d: ClienteNuevo) => api.post<ClienteConSedes>('/clientes', d).then(datos),
  actualizar: (id: number, d: ClienteCambios) => api.put<ClienteConSedes>(`/clientes/${id}`, d).then(datos),
  eliminar: (id: number) => api.delete(`/clientes/${id}`).then(() => undefined),

  listarSedes: (clienteId: number) => api.get<{ data: Sede[] }>(`/clientes/${clienteId}/sedes`).then((r) => r.data.data),
  crearSede: (clienteId: number, d: SedeDatos) => api.post<Sede>(`/clientes/${clienteId}/sedes`, d).then(datos),
  actualizarSede: (clienteId: number, sedeId: number, d: Partial<SedeDatos & { activo: boolean }>) =>
    api.put<Sede>(`/clientes/${clienteId}/sedes/${sedeId}`, d).then(datos),
  eliminarSede: (clienteId: number, sedeId: number) => api.delete(`/clientes/${clienteId}/sedes/${sedeId}`).then(() => undefined),
};
