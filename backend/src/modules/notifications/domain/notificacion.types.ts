export interface NotificacionVista {
  id: number;
  tipo: string;
  titulo: string;
  mensaje: string;
  solicitud_id: number | null;
  solicitud_codigo: string | null;
  leida: boolean;
  created_at: Date;
}

export interface NotificacionNueva {
  usuarioId: number;
  tipo: string;
  titulo: string;
  mensaje: string;
  solicitudId: number;
}

/** Usuarios que pueden recibir el aviso de un evento (resueltos por el repositorio). */
export interface Destinatarios {
  gestion: number[];
  cliente: number | null;
  tecnico: number | null;
  tecnicoAnterior: number | null;
}

export interface NotificacionRepository {
  listar(usuarioId: number, soloNoLeidas: boolean, limit: number, offset: number): Promise<{ data: NotificacionVista[]; total: number; noLeidas: number }>;
  /** `false` si la notificación no existe o es de otro usuario. */
  marcarLeida(id: number, usuarioId: number): Promise<boolean>;
  marcarTodas(usuarioId: number): Promise<number>;
  crear(items: NotificacionNueva[]): Promise<void>;
  destinatarios(solicitud: { clienteId: number; tecnicoId: number | null }, tecnicoAnteriorId: number | null): Promise<Destinatarios>;
}
