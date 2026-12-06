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

export interface FiltroTecnicos {
  q?: string;
  especialidad_id?: number;
  disponible?: boolean;
  activo?: boolean;
  limit: number;
  offset: number;
}

/** Datos del alta (contrato TecnicoNuevo). La cuenta de acceso la crea el módulo users. */
export interface TecnicoNuevo {
  nombre: string;
  email: string;
  password: string;
  cedula: string;
  telefono?: string | null;
  max_solicitudes_activas?: number;
  especialidades: number[];
}

/** Cambios que puede hacer el ADMIN (PUT /tecnicos/{id}). */
export interface TecnicoCambios {
  nombre?: string;
  email?: string;
  cedula?: string;
  telefono?: string | null;
  disponible?: boolean;
  max_solicitudes_activas?: number;
  activo?: boolean;
  especialidades?: number[];
}

export interface TecnicoRepository {
  buscarPorId(id: number): Promise<Tecnico | undefined>;
  cambiarDisponibilidad(id: number, disponible: boolean): Promise<void>;
  listar(filtro: FiltroTecnicos): Promise<{ filas: Tecnico[]; total: number }>;
  existeCedula(cedula: string, exceptoId?: number): Promise<boolean>;
  especialidadesValidas(ids: number[]): Promise<boolean>;
  crear(datos: { usuarioId: number; cedula: string; telefono: string | null; maxSolicitudesActivas: number }): Promise<number>;
  actualizar(id: number, cambios: Omit<TecnicoCambios, 'nombre' | 'email' | 'especialidades'>): Promise<void>;
  reemplazarEspecialidades(id: number, especialidades: number[]): Promise<void>;
  tieneAsignaciones(id: number): Promise<boolean>;
  eliminar(id: number): Promise<void>;
}
