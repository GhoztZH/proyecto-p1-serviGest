/**
 * Validación de identificaciones ecuatorianas (reglas puras, sin dependencias).
 * - Cédula: 10 dígitos, provincia 01–24 o 30, tercer dígito < 6 y dígito verificador (módulo 10).
 * - RUC: 13 dígitos terminados en 001. Persona natural (tercer dígito < 6): los 10 primeros son una cédula válida.
 *   Sociedades (tercer dígito 6 o 9): se valida provincia y estructura.
 */

function provinciaValida(digitos: string): boolean {
  const provincia = Number(digitos.slice(0, 2));
  return (provincia >= 1 && provincia <= 24) || provincia === 30;
}

export function cedulaValida(cedula: string): boolean {
  if (!/^\d{10}$/.test(cedula) || !provinciaValida(cedula)) return false;
  if (Number(cedula[2]) >= 6) return false;
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let valor = Number(cedula[i]) * (i % 2 === 0 ? 2 : 1);
    if (valor > 9) valor -= 9;
    suma += valor;
  }
  const verificador = (10 - (suma % 10)) % 10;
  return verificador === Number(cedula[9]);
}

export function rucValido(ruc: string): boolean {
  if (!/^\d{13}$/.test(ruc) || !ruc.endsWith('001') || !provinciaValida(ruc)) return false;
  const tercero = Number(ruc[2]);
  if (tercero < 6) return cedulaValida(ruc.slice(0, 10));
  return tercero === 6 || tercero === 9;
}

/** Cédula (10) o RUC (13) válidos, como pide el contrato para clientes. */
export function identificacionValida(valor: string): boolean {
  return valor.length === 10 ? cedulaValida(valor) : rucValido(valor);
}
