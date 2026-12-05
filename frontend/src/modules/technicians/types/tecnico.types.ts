/** Ficha del técnico según GET /api/tecnicos/{id} (docs/api/openapi.yaml). */
export interface EspecialidadResumen {
  id: number;
  nombre: string;
}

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
}
