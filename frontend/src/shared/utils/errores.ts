/**
 * Extrae el mensaje de error del formato unificado de la API ({ error: { message } }).
 */
export function mensajeDeError(err: unknown, porDefecto: string): string {
  const e = err as { response?: { data?: { error?: { message?: string } } }; message?: string } | null;
  return e?.response?.data?.error?.message ?? porDefecto;
}

/** Errores por campo que devuelve la API en `error.details` ({ campo, mensaje }[]). */
export function erroresDeCampos(err: unknown): Record<string, string> {
  const e = err as { response?: { data?: { error?: { details?: unknown } } } } | null;
  const detalles = e?.response?.data?.error?.details;
  const mapa: Record<string, string> = {};
  if (Array.isArray(detalles)) {
    for (const d of detalles as { campo?: string; mensaje?: string }[]) {
      if (d.campo && d.mensaje) mapa[d.campo] = d.mensaje;
    }
  }
  return mapa;
}

/** Motivo que devuelve la API en un 409 (p. ej. CARGA_ACTIVA o HISTORIAL al eliminar). */
export function motivoConflicto(err: unknown): string | undefined {
  const e = err as { response?: { status?: number; data?: { error?: { details?: { motivo?: string } } } } } | null;
  return e?.response?.status === 409 ? e.response.data?.error?.details?.motivo : undefined;
}
