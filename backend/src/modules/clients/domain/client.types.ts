export interface Sede {
  id: number;
  cliente_id: number;
  nombre: string;
  direccion: string;
  activo: boolean;
  created_at: Date;
}

export interface Cliente {
  id: number;
  usuario_id: number | null;
  identificacion: string;
  razon_social: string;
  email: string;
  telefono: string | null;
  direccion: string | null;
  activo: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface ClienteListado extends Cliente {
  total_sedes: number;
  cuenta_email: string | null;
}

export interface ClienteDetalle extends Cliente {
  cuenta_email: string | null;
  cuenta_activo: boolean | null;
  sedes: Sede[];
}

export interface SedeNueva {
  nombre: string;
  direccion: string;
}

export interface ClienteNuevo {
  identificacion: string;
  razon_social: string;
  email: string;
  telefono?: string | null;
  direccion?: string | null;
  sedes?: SedeNueva[];
  cuenta?: {
    email: string;
    password: string;
  };
}

export interface ClienteActualizar {
  identificacion?: string;
  razon_social?: string;
  email?: string;
  telefono?: string | null;
  direccion?: string | null;
  activo?: boolean;
}

export interface SedeActualizar {
  nombre?: string;
  direccion?: string;
  activo?: boolean;
}

export interface FiltroClientes {
  q?: string;
  activo?: boolean;
  limit: number;
  offset: number;
}

export interface ClientRepository {
  listar(filtro: FiltroClientes): Promise<{ filas: ClienteListado[]; total: number }>;
  buscarPorId(id: number): Promise<ClienteDetalle | undefined>;
  existeIdentificacion(identificacion: string, exceptoId?: number): Promise<boolean>;
  crear(datos: {
    usuarioId: number | null;
    identificacion: string;
    razonSocial: string;
    email: string;
    telefono: string | null;
    direccion: string | null;
  }): Promise<number>;
  actualizar(id: number, cambios: ClienteActualizar): Promise<void>;
  tieneSolicitudes(clienteId: number): Promise<boolean>;
  eliminar(id: number): Promise<void>;
  listarSedes(clienteId: number): Promise<Sede[]>;
  buscarSede(clienteId: number, sedeId: number): Promise<Sede | undefined>;
  existeNombreSede(clienteId: number, nombre: string, exceptoSedeId?: number): Promise<boolean>;
  crearSede(clienteId: number, datos: SedeNueva): Promise<Sede>;
  actualizarSede(clienteId: number, sedeId: number, cambios: SedeActualizar): Promise<Sede | undefined>;
  sedeTieneSolicitudes(sedeId: number): Promise<boolean>;
  eliminarSede(clienteId: number, sedeId: number): Promise<void>;
}
