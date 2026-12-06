import ExcelJS from 'exceljs';
import { describe, expect, it, vi } from 'vitest';
import { AuditoriaService, MAX_FILAS_EXPORTACION, validarRango } from '../../../src/modules/audit/application/auditoria.service.js';
import {
  COLUMNAS_EXPORTACION,
  filaDeRegistro,
  generarLibroAuditoria,
  jsonACelda,
  textoSeguro,
} from '../../../src/modules/audit/application/exportacion-excel.js';
import type { RegistroAuditoriaVista } from '../../../src/modules/audit/domain/auditoria.types.js';
import { condicionesAuditoria, PgAuditLogger } from '../../../src/modules/audit/infrastructure/pg-auditoria.repository.js';
import { ValidationError } from '../../../src/shared/domain/errors.js';
import { admin } from '../../support/usuarios-prueba.js';

const registro = (over: Partial<RegistroAuditoriaVista> = {}): RegistroAuditoriaVista => ({
  id: 1,
  usuario_id: 1,
  usuario_nombre: 'Admin',
  usuario_email: 'admin@odin.ec',
  entidad: 'usuarios',
  entidad_id: '5',
  accion: 'CREAR',
  datos_antes: null,
  datos_despues: { email: 'a@b.ec' },
  ip: '::1',
  fecha: new Date('2026-12-06T10:00:00Z'),
  ...over,
});

function servicio(filas: RegistroAuditoriaVista[] = [registro()], total = filas.length) {
  const repo = {
    listar: vi.fn(async () => ({ data: filas, total })),
    exportar: vi.fn(async (_f: unknown, max: number) => filas.slice(0, max)),
  };
  const audit = { registrar: vi.fn(async () => {}) };
  return { repo, audit, svc: new AuditoriaService(repo, audit, 'America/Guayaquil') };
}

describe('AuditoriaService', () => {
  it('validarRango: acepta vacío, un solo extremo e iguales; rechaza invertido', () => {
    expect(() => validarRango({})).not.toThrow();
    expect(() => validarRango({ desde: '2026-12-01' })).not.toThrow();
    expect(() => validarRango({ desde: '2026-12-01', hasta: '2026-12-01' })).not.toThrow();
    expect(() => validarRango({ desde: '2026-12-02', hasta: '2026-12-01' })).toThrow(ValidationError);
  });

  it('listar convierte página/límite en offset y arma la meta', async () => {
    const { svc, repo } = servicio([registro()], 45);
    const r = await svc.listar({ entidad: 'usuarios' }, { page: 3, limit: 10 });
    expect(repo.listar).toHaveBeenCalledWith({ entidad: 'usuarios', zonaHoraria: 'America/Guayaquil' }, 10, 20);
    expect(r.meta).toEqual({ page: 3, limit: 10, total: 45, totalPages: 5 });
  });

  it('listar con 0 resultados devuelve totalPages 1 (nunca 0)', async () => {
    const { svc } = servicio([], 0);
    expect((await svc.listar({}, { page: 1, limit: 10 })).meta.totalPages).toBe(1);
  });

  it('paraExportar audita la exportación con el filtro y el número de filas', async () => {
    const { svc, audit } = servicio([registro(), registro({ id: 2 })]);
    const r = await svc.paraExportar({ accion: 'CREAR' }, admin, '10.0.0.1');
    expect(r.truncado).toBe(false);
    expect(r.registros).toHaveLength(2);
    expect(audit.registrar).toHaveBeenCalledWith({
      usuarioId: 1,
      entidad: 'auditoria',
      accion: 'EXPORTAR',
      despues: { filtro: { accion: 'CREAR' }, filas: 2, truncado: false },
      ip: '10.0.0.1',
    });
  });

  it('paraExportar recorta al tope y marca truncado cuando hay más filas (pide una de más)', async () => {
    const muchas = Array.from({ length: MAX_FILAS_EXPORTACION + 1 }, (_, i) => registro({ id: i }));
    const { svc, repo } = servicio(muchas);
    const r = await svc.paraExportar({}, admin, null);
    expect(repo.exportar.mock.calls[0]![1]).toBe(MAX_FILAS_EXPORTACION + 1);
    expect(r.registros).toHaveLength(MAX_FILAS_EXPORTACION);
    expect(r.truncado).toBe(true);
  });

  it('exactamente el tope no se considera truncado', async () => {
    const justas = Array.from({ length: MAX_FILAS_EXPORTACION }, (_, i) => registro({ id: i }));
    expect((await servicio(justas).svc.paraExportar({}, admin, null)).truncado).toBe(false);
  });

  it('paraExportar con rango inválido no consulta ni audita', async () => {
    const { svc, repo, audit } = servicio();
    await expect(svc.paraExportar({ desde: '2026-12-02', hasta: '2026-12-01' }, admin, null)).rejects.toThrow(ValidationError);
    expect(repo.exportar).not.toHaveBeenCalled();
    expect(audit.registrar).not.toHaveBeenCalled();
  });
});

describe('exportación a Excel', () => {
  it('textoSeguro prefija con apóstrofo lo que Excel interpretaría como fórmula', () => {
    for (const peligroso of ['=1+1', '+SUM(A1)', '-2', '@cmd', '\tx', '\rx']) expect(textoSeguro(peligroso)).toBe(`'${peligroso}`);
    for (const normal of ['normal', '', 'a=b', ' =x']) expect(textoSeguro(normal)).toBe(normal);
  });

  it('jsonACelda: vacío para null/undefined, JSON en una línea y recorte de celdas gigantes', () => {
    expect(jsonACelda(null)).toBe('');
    expect(jsonACelda(undefined)).toBe('');
    expect(jsonACelda({ a: 1 })).toBe('{"a":1}');
    const largo = jsonACelda({ x: 'y'.repeat(40_000) });
    expect(largo.length).toBeLessThanOrEqual(32_001);
    expect(largo.endsWith('…')).toBe(true);
  });

  it('filaDeRegistro: usuario por nombre, por id o "Sistema", y campos vacíos como texto vacío', () => {
    expect(filaDeRegistro(registro())[1]).toBe('Admin');
    expect(filaDeRegistro(registro({ usuario_nombre: null, usuario_id: 9 }))[1]).toBe('Usuario #9');
    const sistema = filaDeRegistro(registro({ usuario_nombre: null, usuario_id: null, usuario_email: null, entidad_id: null, ip: null }));
    expect(sistema.slice(1, 7)).toEqual(['Sistema', '', 'usuarios', '', 'CREAR', '']);
    expect(filaDeRegistro(registro())).toHaveLength(COLUMNAS_EXPORTACION.length);
  });

  it('un nombre malicioso se neutraliza en la fila', () => {
    expect(filaDeRegistro(registro({ usuario_nombre: '=HYPERLINK("http://x")' }))[1]).toBe(`'=HYPERLINK("http://x")`);
  });

  it('el libro generado se puede leer: encabezados, filas, fecha real, panel fijo y autofiltro', async () => {
    const buffer = await generarLibroAuditoria([registro(), registro({ id: 2, usuario_nombre: '=cmd' })]);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(buffer as unknown as ArrayBuffer);
    const hoja = libro.getWorksheet('Auditoría')!;
    expect(hoja.rowCount).toBe(3);
    expect(hoja.getRow(1).values).toEqual([undefined, ...COLUMNAS_EXPORTACION]);
    expect(hoja.getRow(2).getCell(1).value).toEqual(new Date('2026-12-06T10:00:00Z'));
    expect(hoja.getRow(2).getCell(9).value).toBe('{"email":"a@b.ec"}');
    expect(hoja.getRow(3).getCell(2).value).toBe("'=cmd");
    expect(hoja.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 });
    expect(hoja.autoFilter).toBeTruthy();
  });

  it('sin registros genera solo el encabezado', async () => {
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load((await generarLibroAuditoria([])) as unknown as ArrayBuffer);
    expect(libro.getWorksheet('Auditoría')!.rowCount).toBe(1);
  });
});

describe('SQL de auditoría', () => {
  const base = { zonaHoraria: 'America/Guayaquil' };

  it('sin filtros no hay WHERE', () => {
    expect(condicionesAuditoria(base)).toEqual({ where: '', params: [] });
  });

  it('combina filtros con parámetros numerados; usuarioId 0 sigue siendo un filtro válido', () => {
    const { where, params } = condicionesAuditoria({ ...base, entidad: 'sesion', accion: 'LOGIN', usuarioId: 0, desde: '2026-12-01', hasta: '2026-12-05' });
    expect(params).toEqual(['sesion', 'LOGIN', 0, 'America/Guayaquil', '2026-12-01', 'America/Guayaquil', '2026-12-05']);
    expect(where).toBe(
      'WHERE a.entidad = $1 AND a.accion = $2 AND a.usuario_id = $3 AND (a.fecha AT TIME ZONE $4)::date >= $5::date AND (a.fecha AT TIME ZONE $6)::date <= $7::date',
    );
  });
});

describe('PgAuditLogger', () => {
  it('serializa antes/después a JSON, convierte entidadId a texto y deja nulos los ausentes', async () => {
    const execute = vi.fn(async (_sql: string, _params?: unknown[]) => {});
    await new PgAuditLogger({ execute } as never).registrar({ usuarioId: 1, entidad: 'usuarios', entidadId: 5, accion: 'CREAR', despues: { a: 1 } });
    expect(execute.mock.calls[0]![1]).toEqual([1, 'usuarios', '5', 'CREAR', null, '{"a":1}', null]);
  });

  it('un fallo de base de datos no se propaga (auditar no debe romper la operación)', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const execute = vi.fn(async () => {
      throw new Error('caída');
    });
    await expect(new PgAuditLogger({ execute } as never).registrar({ usuarioId: null, entidad: 'sesion', accion: 'LOGIN_FALLIDO' })).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
