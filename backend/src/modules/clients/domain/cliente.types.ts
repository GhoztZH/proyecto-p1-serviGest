/** Sede (sucursal) de un cliente donde se atienden las solicitudes. */
export interface Sede {
  id: number;
  cliente_id: number;
  nombre: string;
  direccion: string;
  activo: boolean;
  created_at: Date;
}

/** Empresa o persona cliente. `email` es el correo comercial; `cuenta_email` el de acceso (si tiene cuenta). */
export interface Cliente {
  id: number;
  usuario_id: number | null;
  identificacion: string;
  razon_social: string;
  email: string;
  telefono: string | null;
  direccion: string | null;
  activo: boolean;
  cuenta_email: string | null;
  total_sedes: number;
  total_solicitudes: number;
  created_at: Date;
  updated_at: Date;
}

export interface ClienteConSedes extends Cliente {
  sedes: Sede[];
}

export interface FiltroClientes {
  q?: string;
  activo?: boolean;
  limit: number;
  offset: number;
}

export interface SedeDatos {
  nombre: string;
  direccion: string;
}

export interface CuentaCliente {
  email: string;
  password?: string;
}

/** Contrato ClienteNuevo. */
export interface ClienteNuevo {
  identificacion: string;
  razon_social: string;
  email: string;
  telefono?: string | null;
  direccion?: string | null;
  sedes?: SedeDatos[];
  cuenta?: CuentaCliente;
}

export interface ClienteCambios {
  identificacion?: string;
  razon_social?: string;
  email?: string;
  telefono?: string | null;
  direccion?: string | null;
  activo?: boolean;
  cuenta?: CuentaCliente;
}

export type ClienteFicha = Omit<ClienteCambios, 'cuenta'>;

export interface ClienteRepository {
  listar(filtro: FiltroClientes): Promise<{ filas: Cliente[]; total: number }>;
  buscarPorId(id: number): Promise<Cliente | undefined>;
  existeIdentificacion(identificacion: string, exceptoId?: number): Promise<boolean>;
  crear(datos: Required<Pick<ClienteNuevo, 'identificacion' | 'razon_social' | 'email'>> & { telefono: string | null; direccion: string | null }): Promise<number>;
  actualizar(id: number, cambios: ClienteFicha): Promise<void>;
  vincularCuenta(id: number, usuarioId: number): Promise<void>;
  tieneSolicitudes(id: number): Promise<boolean>;
  eliminar(id: number): Promise<void>;

  listarSedes(clienteId: number): Promise<Sede[]>;
  buscarSede(clienteId: number, sedeId: number): Promise<Sede | undefined>;
  crearSede(clienteId: number, datos: SedeDatos): Promise<number>;
  actualizarSede(sedeId: number, cambios: Partial<SedeDatos> & { activo?: boolean }): Promise<void>;
  sedeTieneSolicitudes(sedeId: number): Promise<boolean>;
  eliminarSede(sedeId: number): Promise<void>;
}
