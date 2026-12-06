import { describe, expect, it, vi } from 'vitest';
import type { Database } from '../../../src/shared/db/database.js';
import type { HistorialItem } from '../../../src/shared/application/ports.js';
import { PgHistorialSolicitudes } from '../../../src/modules/requests/infrastructure/persistence/pg-historial.repository.js';

function fakeDb(overrides: Partial<Database> = {}): Database {
  return {
    query: vi.fn(async () => []),
    one: vi.fn(async () => undefined),
    execute: vi.fn(async () => {}),
    ping: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
    run: vi.fn(async (work: () => Promise<unknown>) => work()),
    afterCommit: vi.fn(),
    ...overrides,
  } as unknown as Database;
}

describe('PgHistorialSolicitudes (D1: el historial dejó de estar vacío)', () => {
  it('registrar() inserta la entrada resolviendo los códigos de estado por subconsulta', async () => {
    const execute = vi.fn(async () => {});
    const db = fakeDb({ execute });

    const historial = new PgHistorialSolicitudes(db);
    await historial.registrar({
      solicitudId: 10,
      usuarioId: 5,
      accion: 'CAMBIO_ESTADO',
      estadoAnterior: 'EN_PROCESO',
      estadoNuevo: 'RESUELTA',
      comentario: 'Se reemplazó el fusor.',
    });

    expect(execute).toHaveBeenCalledTimes(1);
    const [sql, params] = execute.mock.calls[0] as unknown as [string, unknown[]];
    expect(sql).toMatch(/INSERT INTO historial_solicitudes/);
    expect(sql).toMatch(/SELECT id FROM estados WHERE codigo = \$4/);
    expect(params).toEqual([10, 5, 'CAMBIO_ESTADO', 'EN_PROCESO', 'RESUELTA', 'Se reemplazó el fusor.', null]);
  });

  it('registrar() serializa el detalle como JSON cuando se provee', async () => {
    const execute = vi.fn(async () => {});
    const db = fakeDb({ execute });
    const historial = new PgHistorialSolicitudes(db);

    await historial.registrar({
      solicitudId: 1,
      usuarioId: 2,
      accion: 'REAPERTURA',
      detalle: { resolucion_anterior: 'texto' },
    });

    const [, params] = execute.mock.calls[0] as unknown as [string, unknown[]];
    expect(params[6]).toBe(JSON.stringify({ resolucion_anterior: 'texto' }));
  });

  it('listar() devuelve las filas ordenadas que entrega la consulta (ya no [] fijo)', async () => {
    const filas: HistorialItem[] = [
      { id: 1, accion: 'CREACION', estado_anterior: null, estado_nuevo: 'REGISTRADA', comentario: null, detalle: null, usuario_nombre: 'Ana', usuario_rol: 'CLIENTE', fecha: new Date('2026-01-01') },
      { id: 2, accion: 'CAMBIO_ESTADO', estado_anterior: 'REGISTRADA', estado_nuevo: 'APROBADA', comentario: null, detalle: null, usuario_nombre: 'Coordinador', usuario_rol: 'COORDINADOR', fecha: new Date('2026-01-02') },
    ];
    const query = vi.fn(async () => filas);
    const db = fakeDb({ query: query as unknown as Database['query'] });
    const historial = new PgHistorialSolicitudes(db);

    const resultado = await historial.listar(10);

    expect(query).toHaveBeenCalledWith(expect.stringMatching(/FROM historial_solicitudes/), [10]);
    expect(resultado).toEqual(filas);
    expect(resultado).toHaveLength(2);
  });
});
