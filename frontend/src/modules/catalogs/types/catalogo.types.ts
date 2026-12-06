/** Catálogos del contrato (docs/api/openapi.yaml, etiqueta Catálogos). */
export interface Especialidad {
  id: number;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
  total_tecnicos: number;
  total_categorias: number;
}

export interface Categoria {
  id: number;
  nombre: string;
  descripcion: string | null;
  especialidad_id: number;
  especialidad_nombre: string;
  activo: boolean;
  total_solicitudes: number;
}

export interface PrioridadPlazo {
  id: number;
  codigo: string;
  nombre: string;
  horas_plazo: number;
  orden: number;
}

export interface Parametro {
  clave: string;
  valor: string;
  descripcion: string | null;
  updated_at: string | null;
}

export interface DatosCatalogo {
  nombre?: string;
  descripcion?: string | null;
  activo?: boolean;
  especialidad_id?: number;
}
