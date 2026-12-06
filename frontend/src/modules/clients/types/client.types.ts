import type { Meta } from '../../../shared/types/api.js';

export interface Sede {
  id: number;
  cliente_id: number;
  nombre: string;
  direccion: string;
  activo: boolean;
  created_at: string;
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
  created_at: string;
  updated_at: string;
  cuenta_email: string | null;
}

export interface ClienteListado extends Cliente {
  total_sedes: number;
}

export interface ClienteDetalle extends Cliente {
  cuenta_activo: boolean | null;
  sedes: Sede[];
}

export interface PaginaClientes {
  data: ClienteListado[];
  meta: Meta;
}

export interface SedeNueva {
  nombre: string;
  direccion: string;
}

export interface ClienteNuevo {
  identificacion: string;
  razon_social: string;
  email: string;
  telefono?: string;
  direccion?: string;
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
