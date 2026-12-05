/** Especialidad resumida que se muestra en la ficha del técnico. */
export interface EspecialidadResumen {
  id: number;
  nombre: string;
}

/** Ficha del técnico con su carga actual (solicitudes ASIGNADA, EN_PROCESO o PENDIENTE_INFO). */
export interface Tecnico {
  id: number;
  usuario_id: number;
  nombre: string;
  email: string;
  cedula: string;
  telefono: string | null;
  disponible: boolean;
  max_solicitudes_activas: number;
  carga_actual: number;
  activo: boolean;
  especialidades: EspecialidadResumen[];
  created_at: Date;
  updated_at: Date;
}

export interface TecnicoRepository {
  buscarPorId(id: number): Promise<Tecnico | undefined>;
  cambiarDisponibilidad(id: number, disponible: boolean): Promise<void>;
}
