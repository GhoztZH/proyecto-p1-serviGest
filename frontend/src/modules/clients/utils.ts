/** Formato de identificación del cliente (validación completa en la API). */
export function identificacionConFormato(valor: string): boolean {
  return /^\d{10}$/.test(valor) || /^\d{10}001$/.test(valor);
}

export const MENSAJE_IDENTIFICACION = 'Cédula de 10 dígitos o RUC de 13 que termine en 001';
