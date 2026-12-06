/** Clientes y sedes según el contrato (docs/api/openapi.yaml, etiqueta Clientes). */
export interface Sede {
  id: number;
  cliente_id: number;
  nombre: string;
  direccion: string;
  activo: boolean;
}

export interface Cliente {
  id: number;
  usuario_id: number | null;
  identificacion: string;
  razon_social: string;
  /** Correo comercial de la empresa (no es el de acceso). */
  email: string;
  telefono: string | null;
  direccion: string | null;
  activo: boolean;
  /** Correo de la cuenta de acceso, si el cliente tiene una. */
  cuenta_email: string | null;
  total_sedes: number;
  total_solicitudes: number;
}

export interface ClienteConSedes extends Cliente {
  sedes: Sede[];
}

export interface SedeDatos {
  nombre: string;
  direccion: string;
}

/** Contrato ClienteNuevo (POST /api/clientes). */
export interface ClienteNuevo {
  identificacion: string;
  razon_social: string;
  email: string;
  telefono?: string;
  direccion?: string;
  sedes?: SedeDatos[];
  cuenta?: { email: string; password?: string };
}

export type ClienteCambios = Partial<Omit<ClienteNuevo, 'sedes'> & { activo: boolean }>;
