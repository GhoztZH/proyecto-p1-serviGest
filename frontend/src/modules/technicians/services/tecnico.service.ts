import { api } from '../../../shared/api/client.js';
import type { Tecnico } from '../types/tecnico.types.js';

const datos = <T>(r: { data: T }) => r.data;

export const tecnicoService = {
  obtener: (id: number) => api.get<Tecnico>(`/tecnicos/${id}`).then(datos),
  cambiarMiDisponibilidad: (disponible: boolean) =>
    api.patch<Tecnico>('/tecnicos/me/disponibilidad', { disponible }).then(datos),
};
