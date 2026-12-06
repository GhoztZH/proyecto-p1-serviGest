import ExcelJS from 'exceljs';
import type { RegistroAuditoriaVista } from '../domain/auditoria.types.js';

export const COLUMNAS_EXPORTACION = [
  'Fecha',
  'Usuario',
  'Correo',
  'Entidad',
  'ID entidad',
  'Acción',
  'IP',
  'Datos antes',
  'Datos después',
] as const;

/**
 * Evita la inyección de fórmulas: una celda de texto que empieza por = + - @ (o tabulación / retorno)
 * se interpretaría como fórmula al abrir el archivo en Excel.
 */
export function textoSeguro(valor: string): string {
  return /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
}

/** Los JSON se aplanan a una línea; Excel limita cada celda a 32 767 caracteres. */
export function jsonACelda(valor: unknown): string {
  if (valor === null || valor === undefined) return '';
  const texto = JSON.stringify(valor);
  return textoSeguro(texto.length > 32_000 ? `${texto.slice(0, 32_000)}…` : texto);
}

export function filaDeRegistro(r: RegistroAuditoriaVista): (string | Date)[] {
  return [
    r.fecha,
    textoSeguro(r.usuario_nombre ?? (r.usuario_id ? `Usuario #${r.usuario_id}` : 'Sistema')),
    textoSeguro(r.usuario_email ?? ''),
    textoSeguro(r.entidad),
    textoSeguro(r.entidad_id ?? ''),
    textoSeguro(r.accion),
    textoSeguro(r.ip ?? ''),
    jsonACelda(r.datos_antes),
    jsonACelda(r.datos_despues),
  ];
}

/** Genera el libro .xlsx de la auditoría (una hoja, encabezado fijo y filtro automático). */
export async function generarLibroAuditoria(registros: RegistroAuditoriaVista[]): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  libro.creator = 'ODÍN';
  libro.created = new Date();
  const hoja = libro.addWorksheet('Auditoría', { views: [{ state: 'frozen', ySplit: 1 }] });
  hoja.columns = [
    { header: COLUMNAS_EXPORTACION[0], width: 20, style: { numFmt: 'dd/mm/yyyy hh:mm:ss' } },
    { header: COLUMNAS_EXPORTACION[1], width: 26 },
    { header: COLUMNAS_EXPORTACION[2], width: 30 },
    { header: COLUMNAS_EXPORTACION[3], width: 16 },
    { header: COLUMNAS_EXPORTACION[4], width: 12 },
    { header: COLUMNAS_EXPORTACION[5], width: 22 },
    { header: COLUMNAS_EXPORTACION[6], width: 16 },
    { header: COLUMNAS_EXPORTACION[7], width: 50 },
    { header: COLUMNAS_EXPORTACION[8], width: 50 },
  ];
  hoja.getRow(1).font = { bold: true };
  for (const r of registros) hoja.addRow(filaDeRegistro(r));
  hoja.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: COLUMNAS_EXPORTACION.length } };
  return Buffer.from(await libro.xlsx.writeBuffer());
}
