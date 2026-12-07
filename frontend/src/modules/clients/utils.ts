/** Formato de identificación del cliente (validación completa en la API). */
export function identificacionConFormato(valor: string): boolean {
  return /^\d{10}$/.test(valor) || /^\d{10}001$/.test(valor);
}

export const MENSAJE_IDENTIFICACION = 'Cédula de 10 dígitos o RUC de 13 que termine en 001';

/** La matriz es la sede llamada "Matriz" (el nombre es único por cliente); el resto son sedes. */
export const NOMBRE_MATRIZ = 'Matriz';
export const esMatriz = (sede: { nombre: string }): boolean => sede.nombre.trim().toLowerCase() === NOMBRE_MATRIZ.toLowerCase();

/** Separa la matriz de las demás sedes y descarta las inactivas (no se puede registrar nada en ellas). */
export function separarMatrizYSedes<T extends { nombre: string; activo?: boolean }>(sedes: T[]): { matriz: T | undefined; sedes: T[] } {
  const activas = sedes.filter((s) => s.activo !== false);
  return { matriz: activas.find(esMatriz), sedes: activas.filter((s) => !esMatriz(s)) };
}
