import { api } from '../../../shared/api/client.js';
import type { Categoria, DatosCatalogo, Especialidad, Parametro, PrioridadPlazo } from '../types/catalogo.types.js';

const lista = <T>(r: { data: { data: T[] } }) => r.data.data;
const datos = <T>(r: { data: T }) => r.data;

export const catalogoService = {
  especialidades: (activo?: boolean) =>
    api.get<{ data: Especialidad[] }>('/especialidades', { params: activo === undefined ? {} : { activo } }).then(lista),
  crearEspecialidad: (d: DatosCatalogo) => api.post<Especialidad>('/especialidades', d).then(datos),
  actualizarEspecialidad: (id: number, d: DatosCatalogo) => api.put<Especialidad>(`/especialidades/${id}`, d).then(datos),
  eliminarEspecialidad: (id: number) => api.delete(`/especialidades/${id}`).then(() => undefined),

  categorias: () => api.get<{ data: Categoria[] }>('/categorias').then(lista),
  crearCategoria: (d: DatosCatalogo) => api.post<Categoria>('/categorias', d).then(datos),
  actualizarCategoria: (id: number, d: DatosCatalogo) => api.put<Categoria>(`/categorias/${id}`, d).then(datos),
  eliminarCategoria: (id: number) => api.delete(`/categorias/${id}`).then(() => undefined),

  prioridades: () => api.get<{ data: PrioridadPlazo[] }>('/prioridades').then(lista),
  actualizarPrioridad: (id: number, d: { nombre?: string; horas_plazo?: number }) =>
    api.put<PrioridadPlazo>(`/prioridades/${id}`, d).then(datos),

  parametros: () => api.get<{ data: Parametro[] }>('/parametros').then(lista),
  actualizarParametro: (clave: string, valor: string) => api.put<Parametro>(`/parametros/${clave}`, { valor }).then(datos),
};
