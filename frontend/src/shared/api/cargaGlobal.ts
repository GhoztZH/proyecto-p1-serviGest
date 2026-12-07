/**
 * Contador global de peticiones HTTP en curso. Alimenta la barra de progreso superior (`BarraCarga`).
 * Las peticiones en segundo plano (p. ej. el contador de notificaciones) se excluyen con `silencioso: true`.
 */
let pendientes = 0;
const oyentes = new Set<() => void>();

const avisar = () => oyentes.forEach((fn) => fn());

export const cargaGlobal = {
  iniciar(): void {
    pendientes += 1;
    avisar();
  },
  terminar(): void {
    pendientes = Math.max(0, pendientes - 1);
    avisar();
  },
  /** ¿Hay alguna petición en curso? (snapshot para `useSyncExternalStore`) */
  hayActividad: (): boolean => pendientes > 0,
  suscribir(fn: () => void): () => void {
    oyentes.add(fn);
    return () => oyentes.delete(fn);
  },
  /** Solo para pruebas. */
  reiniciar(): void {
    pendientes = 0;
    avisar();
  },
};
