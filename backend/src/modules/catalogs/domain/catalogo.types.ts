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

export interface Prioridad {
  id: number;
  codigo: string;
  nombre: string;
  horas_plazo: number;
  orden: number;
}

export interface Estado {
  id: number;
  codigo: string;
  nombre: string;
  es_final: boolean;
  orden: number;
}

export interface EspecialidadDatos {
  nombre?: string;
  descripcion?: string | null;
  activo?: boolean;
}

export interface CategoriaDatos extends EspecialidadDatos {
  especialidad_id?: number;
}

export interface PrioridadCambios {
  nombre?: string;
  horas_plazo?: number;
}

export interface CatalogoRepository {
  listarEspecialidades(activo?: boolean): Promise<Especialidad[]>;
  buscarEspecialidad(id: number): Promise<Especialidad | undefined>;
  crearEspecialidad(datos: { nombre: string; descripcion: string | null }): Promise<number>;
  actualizarEspecialidad(id: number, cambios: EspecialidadDatos): Promise<void>;
  eliminarEspecialidad(id: number): Promise<void>;

  listarCategorias(filtro: { activo?: boolean; especialidad_id?: number }): Promise<Categoria[]>;
  buscarCategoria(id: number): Promise<Categoria | undefined>;
  crearCategoria(datos: { nombre: string; descripcion: string | null; especialidad_id: number }): Promise<number>;
  actualizarCategoria(id: number, cambios: CategoriaDatos): Promise<void>;
  eliminarCategoria(id: number): Promise<void>;

  listarPrioridades(): Promise<Prioridad[]>;
  buscarPrioridad(id: number): Promise<Prioridad | undefined>;
  actualizarPrioridad(id: number, cambios: PrioridadCambios): Promise<void>;

  listarEstados(): Promise<Estado[]>;
}
