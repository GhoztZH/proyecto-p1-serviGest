/**
 * Validación de identificaciones ecuatorianas (reglas puras, sin dependencias).
 * - Cédula: 10 dígitos, provincia 01–24 o 30, tercer dígito < 6 y dígito verificador (módulo 10).
 * - RUC: 13 dígitos terminados en 001. Persona natural (tercer dígito < 6): los 10 primeros son una cédula válida.
 *   Sociedad pública (tercer dígito 6): termina en 0001 y cumple módulo 11 (coeficientes 3,2,7,6,5,4,3,2; verificador en la posición 9).
 *   Sociedad privada (tercer dígito 9): cumple módulo 11 (coeficientes 4,3,2,7,6,5,4,3,2; verificador en la posición 10).
 */

const COEF_PUBLICO = [3, 2, 7, 6, 5, 4, 3, 2] as const;
const COEF_PRIVADO = [4, 3, 2, 7, 6, 5, 4, 3, 2] as const;

/** Módulo 11: el dígito verificador está en `posVerificador` (índice base 0). */
function modulo11Valido(valor: string, coeficientes: readonly number[], posVerificador: number): boolean {
  let suma = 0;
  for (let i = 0; i < coeficientes.length; i++) suma += Number(valor[i]) * coeficientes[i]!;
  const residuo = suma % 11;
  const verificador = residuo === 0 ? 0 : 11 - residuo;
  return verificador !== 10 && verificador === Number(valor[posVerificador]);
}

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
  if (tercero === 6) return ruc.slice(9) === '0001' && modulo11Valido(ruc, COEF_PUBLICO, 8);
  if (tercero === 9) return modulo11Valido(ruc, COEF_PRIVADO, 9);
  return false;
}

/** Cédula (10) o RUC (13) válidos, como pide el contrato para clientes. */
export function identificacionValida(valor: string): boolean {
  return valor.length === 10 ? cedulaValida(valor) : rucValido(valor);
}
