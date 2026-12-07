import { api, limpiarParams } from '../../../shared/api/client.js';
import type { Pagina, Rol, Usuario } from '../../../shared/types/api.js';

const datos = <T>(r: { data: T }) => r.data;

export const userService = {
  listar: (params: { page?: number; limit?: number; q?: string; rol?: Rol | ''; activo?: boolean | '' }) =>
    api.get<Pagina<Usuario>>('/usuarios', { params: limpiarParams(params) }).then(datos),
  obtener: (id: number) => api.get<Usuario>(`/usuarios/${id}`).then(datos),
  crear: (d: { nombre: string; email: string; password: string; rol: 'ADMIN' | 'COORDINADOR' }) =>
    api.post<Usuario>('/usuarios', d).then(datos),
  actualizar: (id: number, d: Partial<{ nombre: string; email: string; activo: boolean; rol: 'ADMIN' | 'COORDINADOR' }>) =>
    api.put<Usuario>(`/usuarios/${id}`, d).then(datos),
  eliminar: (id: number) => api.delete(`/usuarios/${id}`).then(() => undefined),
  restablecerPassword: (id: number, password: string) =>
    api.post(`/usuarios/${id}/reset-password`, { password }).then(() => undefined),
};
