import { api, limpiarParams } from '../../../shared/api/client.js';
import type {
  ClienteActualizar,
  ClienteDetalle,
  ClienteNuevo,
  PaginaClientes,
  Sede,
  SedeActualizar,
  SedeNueva,
} from '../types/client.types.js';

const datos = <T>(r: { data: T }) => r.data;

export const clientService = {
  listar: (params: { page?: number; limit?: number; q?: string; activo?: boolean | '' }) =>
    api.get<PaginaClientes>('/clientes', { params: limpiarParams(params) }).then(datos),

  obtener: (id: number) => api.get<ClienteDetalle>(`/clientes/${id}`).then(datos),

  crear: (payload: ClienteNuevo) => api.post<ClienteDetalle>('/clientes', payload).then(datos),

  actualizar: (id: number, cambios: ClienteActualizar) =>
    api.put<ClienteDetalle>(`/clientes/${id}`, cambios).then(datos),

  eliminar: (id: number) => api.delete(`/clientes/${id}`).then(() => undefined),

  listarSedes: (clienteId: number) =>
    api.get<{ data: Sede[] }>(`/clientes/${clienteId}/sedes`).then((r) => r.data.data),

  crearSede: (clienteId: number, sede: SedeNueva) =>
    api.post<Sede>(`/clientes/${clienteId}/sedes`, sede).then(datos),

  actualizarSede: (clienteId: number, sedeId: number, cambios: SedeActualizar) =>
    api.put<Sede>(`/clientes/${clienteId}/sedes/${sedeId}`, cambios).then(datos),

  eliminarSede: (clienteId: number, sedeId: number) =>
    api.delete(`/clientes/${clienteId}/sedes/${sedeId}`).then(() => undefined),
};
