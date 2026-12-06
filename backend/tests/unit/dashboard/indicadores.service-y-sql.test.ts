import { describe, expect, it, vi } from 'vitest';
import { IndicadoresService } from '../../../src/modules/dashboard/application/indicadores.service.js';
import type { DatosCrudos, FiltroIndicadores } from '../../../src/modules/dashboard/domain/indicadores.types.js';
import { condicionesIndicadores } from '../../../src/modules/dashboard/infrastructure/pg-indicadores.repository.js';
import { admin, cliente } from '../../support/usuarios-prueba.js';

const vacio: DatosCrudos = {
  porEstado: [],
  porPrioridad: [],
  cargaPorTecnico: [{ nombre: 'X', activas: 1, maximo: 5, resueltas: 0 }],
  tiempos: [],
  aTiempo: 0,
  fueraDePlazo: 0,
  vencidas: 0,
  porVencer: 0,
  abiertas: 0,
  creadasPorDia: [],
  resueltasPorDia: [],
};

function servicio(umbral = 40) {
  const repo = { consultar: vi.fn(async (_f: FiltroIndicadores) => vacio) };
  const parametros = { numero: vi.fn(async () => umbral) };
  const reloj = { now: () => new Date('2026-12-06T15:00:00Z') };
  return { repo, parametros, svc: new IndicadoresService(repo, parametros, reloj, 'America/Guayaquil') };
}

describe('IndicadoresService', () => {
  it('lee el umbral "por vencer" del parámetro operativo y lo pasa al repositorio', async () => {
    const { svc, repo, parametros } = servicio(40);
    await svc.obtener(admin, {});
    expect(parametros.numero).toHaveBeenCalledWith('UMBRAL_POR_VENCER_PCT', 25);
    expect(repo.consultar.mock.calls[0]![0]).toMatchObject({ umbralPorVencerPct: 40, desde: '2026-11-07', hasta: '2026-12-06' });
  });

  it('el CLIENTE consulta con su empresa forzada y no recibe la carga por técnico', async () => {
    const { svc, repo } = servicio();
    const r = await svc.obtener(cliente, { clienteId: 99 });
    expect(repo.consultar.mock.calls[0]![0].clienteId).toBe(7);
    expect(r.cargaPorTecnico).toEqual([]);
  });

  it('el ADMIN sí recibe la carga por técnico', async () => {
    const { svc } = servicio();
    expect((await svc.obtener(admin, {})).cargaPorTecnico).toHaveLength(1);
  });

  it('un rango inválido falla antes de tocar la base', async () => {
    const { svc, repo } = servicio();
    await expect(svc.obtener(admin, { desde: '2026-02-01', hasta: '2026-01-01' })).rejects.toThrow();
    expect(repo.consultar).not.toHaveBeenCalled();
  });
});

describe('condicionesIndicadores (SQL parametrizado)', () => {
  const base: FiltroIndicadores = { desde: '2026-12-01', hasta: '2026-12-31', zonaHoraria: 'America/Guayaquil', umbralPorVencerPct: 25 };

  it('sin período ni filtros produce TRUE y ningún parámetro', () => {
    expect(condicionesIndicadores(base, null)).toEqual({ sql: 'TRUE', params: [] });
  });

  it('el período usa la zona horaria y el campo pedido, con 3 parámetros ($1 zona, $2 desde, $3 hasta)', () => {
    const { sql, params } = condicionesIndicadores(base, 's.fecha_resolucion');
    expect(params).toEqual(['America/Guayaquil', '2026-12-01', '2026-12-31']);
    expect(sql).toContain('(s.fecha_resolucion AT TIME ZONE $1)::date >= $2::date');
    expect(sql).toContain('(s.fecha_resolucion AT TIME ZONE $1)::date <= $3::date');
  });

  it('cada filtro añade su condición con el siguiente parámetro y nunca interpola valores', () => {
    const { sql, params } = condicionesIndicadores({ ...base, categoriaId: 1, prioridadId: 2, clienteId: 3, tecnicoId: 4 }, null);
    expect(params).toEqual([1, 2, 3, 4]);
    expect(sql).toBe('s.categoria_id = $1 AND s.prioridad_id = $2 AND s.cliente_id = $3 AND s.tecnico_id = $4');
  });

  it('un valor malicioso solo viaja como parámetro', () => {
    const { sql, params } = condicionesIndicadores({ ...base, desde: "2026-01-01'; DROP TABLE solicitudes;--" }, 's.created_at');
    expect(sql).not.toContain('DROP');
    expect(params).toContain("2026-01-01'; DROP TABLE solicitudes;--");
  });
});
