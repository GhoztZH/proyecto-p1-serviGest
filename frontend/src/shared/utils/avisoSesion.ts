/**
 * Mensaje que se muestra en el login tras cerrar la sesión por un motivo que el usuario debe conocer
 * (p. ej. "Tu contraseña cambió"). Se guarda en sessionStorage para sobrevivir a la redirección.
 */
const CLAVE = 'avisoLogin';

export function guardarAvisoSesion(mensaje: string): void {
  try {
    sessionStorage.setItem(CLAVE, mensaje);
  } catch {
    /* almacenamiento no disponible: se omite el aviso */
  }
}

/** Devuelve el aviso pendiente (una sola vez) y lo borra. */
export function tomarAvisoSesion(): string | null {
  try {
    const mensaje = sessionStorage.getItem(CLAVE);
    sessionStorage.removeItem(CLAVE);
    return mensaje;
  } catch {
    return null;
  }
}
