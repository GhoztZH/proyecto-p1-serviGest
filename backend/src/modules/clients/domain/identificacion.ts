const COEF_CEDULA = [2, 1, 2, 1, 2, 1, 2, 1, 2] as const;
const COEF_PUBLICO = [3, 2, 7, 6, 5, 4, 3, 2] as const;
const COEF_PRIVADO = [4, 3, 2, 7, 6, 5, 4, 3, 2] as const;

function provinciaValida(codigo: string): boolean {
  const prov = Number.parseInt(codigo, 10);
  return (prov >= 1 && prov <= 24) || prov === 30;
}

function validarCedula(diez: string): boolean {
  if (!/^\d{10}$/.test(diez)) return false;
  if (!provinciaValida(diez.slice(0, 2))) return false;
  const tercer = Number(diez.charAt(2));
  if (tercer < 0 || tercer > 5) return false;

  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let prod = Number(diez.charAt(i)) * COEF_CEDULA[i]!;
    if (prod >= 10) prod -= 9;
    suma += prod;
  }
  const verificador = (10 - (suma % 10)) % 10;
  return verificador === Number(diez.charAt(9));
}

function validarModulo11(valor: string, coeficientes: readonly number[], posVerificador: number): boolean {
  let suma = 0;
  for (let i = 0; i < coeficientes.length; i++) {
    suma += Number(valor.charAt(i)) * coeficientes[i]!;
  }
  const residuo = suma % 11;
  const verificador = residuo === 0 ? 0 : 11 - residuo;
  if (verificador === 10) return false;
  return verificador === Number(valor.charAt(posVerificador));
}

/**
 * Valida cédula ecuatoriana (10 dígitos) o RUC ecuatoriano (13 dígitos terminado en 001).
 */
export function esIdentificacionValida(identificacion: string): boolean {
  if (!/^\d{10}(\d{3})?$/.test(identificacion)) return false;
  if (identificacion.length === 10) return validarCedula(identificacion);
  if (!identificacion.endsWith('001')) return false;
  if (!provinciaValida(identificacion.slice(0, 2))) return false;

  const tercer = Number(identificacion.charAt(2));
  if (tercer >= 0 && tercer <= 5) {
    return validarCedula(identificacion.slice(0, 10));
  }
  if (tercer === 6) {
    return identificacion.slice(9) === '0001' && validarModulo11(identificacion, COEF_PUBLICO, 8);
  }
  if (tercer === 9) {
    return validarModulo11(identificacion, COEF_PRIVADO, 9);
  }
  return false;
}
