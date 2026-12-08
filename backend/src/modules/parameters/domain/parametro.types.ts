/** Parámetro operativo (tabla `parametros`). */
export interface Parametro {
  clave: string;
  valor: string;
  descripcion: string | null;
  updated_at: Date | null;
}

/** Definición de un parámetro que el sistema conoce: valor por defecto y rango permitido (enteros). */
export interface DefinicionParametro {
  clave: string;
  descripcion: string;
  porDefecto: number;
  minimo: number;
  maximo: number;
}

/** Parámetros que usa la aplicación. Si no están en la tabla, rige el valor por defecto. */
export const PARAMETROS_CONOCIDOS: readonly DefinicionParametro[] = [
  { clave: 'UMBRAL_POR_VENCER_PCT', descripcion: 'Plazo restante (%) para marcar "por vencer"', porDefecto: 25, minimo: 1, maximo: 99 },
  { clave: 'MAX_ADJUNTOS_POR_SOLICITUD', descripcion: 'Máximo de adjuntos por solicitud', porDefecto: 5, minimo: 1, maximo: 20 },
  { clave: 'HORAS_EXPIRACION_RESET', descripcion: 'Vigencia (horas) del token de restablecimiento de contraseña', porDefecto: 2, minimo: 1, maximo: 72 },
];

export function definicionDe(clave: string): DefinicionParametro | undefined {
  return PARAMETROS_CONOCIDOS.find((p) => p.clave === clave);
}

/** Devuelve el mensaje de error si el valor no es válido para la definición; `null` si es válido. */
export function motivoValorInvalido(definicion: DefinicionParametro, valor: string): string | null {
  if (!/^\d+$/.test(valor.trim())) return 'Debe ser un número entero';
  const numero = Number(valor);
  if (numero < definicion.minimo || numero > definicion.maximo) return `Debe estar entre ${definicion.minimo} y ${definicion.maximo}`;
  return null;
}

export interface ParametroRepository {
  listar(): Promise<Parametro[]>;
  buscar(clave: string): Promise<Parametro | undefined>;
  guardar(clave: string, valor: string, descripcion: string): Promise<void>;
}
