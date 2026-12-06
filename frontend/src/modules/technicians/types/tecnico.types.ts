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

/** Contrato TecnicoNuevo (POST /api/tecnicos). */
export interface TecnicoNuevo {
  nombre: string;
  email: string;
  password: string;
  cedula: string;
  telefono?: string;
  max_solicitudes_activas?: number;
  especialidades: number[];
}

/** Cambios que puede hacer el ADMIN (PUT /api/tecnicos/{id}). */
export type TecnicoCambios = Partial<Omit<TecnicoNuevo, 'password'> & { disponible: boolean; activo: boolean }>;

export interface FiltroTecnicos {
  page?: number;
  limit?: number;
  q?: string;
  especialidad_id?: number | '';
  disponible?: boolean | '';
  activo?: boolean | '';
}
