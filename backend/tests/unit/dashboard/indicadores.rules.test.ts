import { describe, expect, it } from 'vitest';
import {
  armarIndicadores,
  completarEvolucion,
  diasEntre,
  fechaEnZona,
  porcentajeCumplimiento,
  promedioGlobal,
  puedeVerCarga,
  resolverFiltros,
  sumarDias,
} from '../../../src/modules/dashboard/application/indicadores.rules.js';
import type { DatosCrudos, FiltroIndicadores } from '../../../src/modules/dashboard/domain/indicadores.types.js';
import { ForbiddenError, ValidationError } from '../../../src/shared/domain/errors.js';
import { admin, cliente, coordinador, tecnico } from '../../support/usuarios-prueba.js';

const ZONA = 'America/Guayaquil';
const AHORA = new Date('2026-12-06T15:00:00Z');

describe('fechas del período', () => {
  it('fechaEnZona usa el día local, no el UTC (01:00 UTC del 7 es todavía el 6 en Guayaquil)', () => {
    expect(fechaEnZona(new Date('2026-12-07T01:00:00Z'), ZONA)).toBe('2026-12-06');
    expect(fechaEnZona(new Date('2026-12-07T06:00:00Z'), ZONA)).toBe('2026-12-07');
  });

  it('sumarDias cruza meses y años, también hacia atrás', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
    expect(sumarDias('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('diasEntre es inclusivo en ambos extremos', () => {
    expect(diasEntre('2026-12-06', '2026-12-06')).toBe(1);
    expect(diasEntre('2026-12-01', '2026-12-30')).toBe(30);
  });
});

describe('resolverFiltros', () => {
  it('sin fechas: últimos 30 días terminando hoy (zona del negocio)', () => {
    const f = resolverFiltros({}, admin, AHORA, ZONA, 25);
    expect(f).toMatchObject({ hasta: '2026-12-06', desde: '2026-11-07', umbralPorVencerPct: 25, zonaHoraria: ZONA });
    expect(diasEntre(f.desde, f.hasta)).toBe(30);
  });

  it('solo "hasta": el período por defecto se calcula hacia atrás desde esa fecha', () => {
    expect(resolverFiltros({ hasta: '2026-03-10' }, admin, AHORA, ZONA, 25).desde).toBe('2026-02-09');
  });

  it('respeta las fechas dadas y los filtros opcionales para ADMIN y COORDINADOR', () => {
    const consulta = { desde: '2026-01-01', hasta: '2026-01-31', categoriaId: 3, prioridadId: 2, clienteId: 9, tecnicoId: 5 };
    for (const user of [admin, coordinador]) {
      expect(resolverFiltros(consulta, user, AHORA, ZONA, 25)).toMatchObject(consulta);
    }
  });

  it('acepta un rango de un solo día y de exactamente 366 días', () => {
    expect(() => resolverFiltros({ desde: '2026-05-05', hasta: '2026-05-05' }, admin, AHORA, ZONA, 25)).not.toThrow();
    expect(() => resolverFiltros({ desde: '2026-01-01', hasta: '2027-01-01' }, admin, AHORA, ZONA, 25)).not.toThrow();
  });

  it('rechaza desde > hasta y rangos de más de 366 días con error de validación', () => {
    const invertido = () => resolverFiltros({ desde: '2026-02-01', hasta: '2026-01-01' }, admin, AHORA, ZONA, 25);
    expect(invertido).toThrow(ValidationError);
    const largo = () => resolverFiltros({ desde: '2026-01-01', hasta: '2027-01-02' }, admin, AHORA, ZONA, 25);
    expect(largo).toThrow(ValidationError);
  });

  it('CLIENTE queda acotado a su empresa e ignora cliente_id/tecnico_id enviados', () => {
    const f = resolverFiltros({ clienteId: 99, tecnicoId: 5 }, cliente, AHORA, ZONA, 25);
    expect(f.clienteId).toBe(7);
    expect(f.tecnicoId).toBeUndefined();
  });

  it('TECNICO queda acotado a sus solicitudes e ignora cliente_id/tecnico_id enviados', () => {
    const f = resolverFiltros({ clienteId: 99, tecnicoId: 5 }, tecnico, AHORA, ZONA, 25);
    expect(f.tecnicoId).toBe(4);
    expect(f.clienteId).toBeUndefined();
  });

  it('un CLIENTE o TECNICO sin ficha asociada no obtiene datos (403)', () => {
    expect(() => resolverFiltros({}, { ...cliente, clienteId: null }, AHORA, ZONA, 25)).toThrow(ForbiddenError);
    expect(() => resolverFiltros({}, { ...tecnico, tecnicoId: null }, AHORA, ZONA, 25)).toThrow(ForbiddenError);
  });

  it('solo gestión puede ver la carga por técnico', () => {
    expect([admin, coordinador, tecnico, cliente].map(puedeVerCarga)).toEqual([true, true, false, false]);
  });
});

describe('cálculos agregados', () => {
  it('porcentajeCumplimiento: null sin datos, 0, 100 y redondeo a un decimal', () => {
    expect(porcentajeCumplimiento(0, 0)).toBeNull();
    expect(porcentajeCumplimiento(0, 4)).toBe(0);
    expect(porcentajeCumplimiento(4, 0)).toBe(100);
    expect(porcentajeCumplimiento(2, 1)).toBe(66.7);
  });

  it('promedioGlobal pondera por cantidad y devuelve null si no hay resueltas', () => {
    expect(promedioGlobal([])).toBeNull();
    // (10h × 1 + 40h × 3) / 4 = 32.5
    expect(promedioGlobal([{ horas: 10, total: 1 }, { horas: 40, total: 3 }])).toBe(32.5);
  });

  it('completarEvolucion rellena con ceros los días sin movimiento y conserva el orden', () => {
    const r = completarEvolucion(
      '2026-12-01',
      '2026-12-04',
      [{ fecha: '2026-12-02', total: 3 }],
      [{ fecha: '2026-12-04', total: 2 }, { fecha: '2026-12-02', total: 1 }],
    );
    expect(r).toEqual([
      { fecha: '2026-12-01', creadas: 0, resueltas: 0 },
      { fecha: '2026-12-02', creadas: 3, resueltas: 1 },
      { fecha: '2026-12-03', creadas: 0, resueltas: 0 },
      { fecha: '2026-12-04', creadas: 0, resueltas: 2 },
    ]);
  });

  it('completarEvolucion ignora filas fuera del rango', () => {
    const r = completarEvolucion('2026-12-01', '2026-12-01', [{ fecha: '2026-11-30', total: 9 }], []);
    expect(r).toEqual([{ fecha: '2026-12-01', creadas: 0, resueltas: 0 }]);
  });
});

describe('armarIndicadores', () => {
  const filtro: FiltroIndicadores = { desde: '2026-12-01', hasta: '2026-12-02', zonaHoraria: ZONA, umbralPorVencerPct: 25, tecnicoId: 4 };
  const crudos: DatosCrudos = {
    porEstado: [
      { codigo: 'REGISTRADA', nombre: 'Registrada', total: 2 },
      { codigo: 'EN_PROCESO', nombre: 'En proceso', total: 1 },
      { codigo: 'RESUELTA', nombre: 'Resuelta', total: 3 },
      { codigo: 'CERRADA', nombre: 'Cerrada', total: 4 },
      { codigo: 'CANCELADA', nombre: 'Cancelada', total: 1 },
    ],
    porPrioridad: [{ codigo: 'ALTA', nombre: 'Alta', total: 11 }],
    cargaPorTecnico: [{ nombre: 'Carlos', activas: 2, maximo: 5, resueltas: 7 }],
    tiempos: [{ codigo: 'ALTA', nombre: 'Alta', horas: 12.345, total: 2 }],
    aTiempo: 6,
    fueraDePlazo: 1,
    vencidas: 1,
    porVencer: 2,
    abiertas: 3,
    creadasPorDia: [{ fecha: '2026-12-01', total: 11 }],
    resueltasPorDia: [],
  };

  it('deriva el resumen del conteo por estado (el total es la suma de todos los estados)', () => {
    expect(armarIndicadores(filtro, crudos, true).resumen).toEqual({ total: 11, abiertas: 3, resueltas: 3, cerradas: 4, canceladas: 1 });
  });

  it('un estado ausente cuenta como 0 y sin datos el cumplimiento y el tiempo son null', () => {
    const vacio = armarIndicadores(filtro, { ...crudos, porEstado: [], tiempos: [], aTiempo: 0, fueraDePlazo: 0 }, true);
    expect(vacio.resumen).toEqual({ total: 0, abiertas: 3, resueltas: 0, cerradas: 0, canceladas: 0 });
    expect(vacio.cumplimiento.porcentaje).toBeNull();
    expect(vacio.tiempoResolucion.global).toBeNull();
  });

  it('filtros efectivos: lo no enviado sale como null', () => {
    expect(armarIndicadores(filtro, crudos, true).filtros).toEqual({
      desde: '2026-12-01',
      hasta: '2026-12-02',
      categoria_id: null,
      prioridad_id: null,
      cliente_id: null,
      tecnico_id: 4,
    });
  });

  it('oculta la carga por técnico si el rol no puede verla', () => {
    expect(armarIndicadores(filtro, crudos, true).cargaPorTecnico).toHaveLength(1);
    expect(armarIndicadores(filtro, crudos, false).cargaPorTecnico).toEqual([]);
  });

  it('expone vencimientos, cumplimiento y tiempos redondeados a un decimal', () => {
    const r = armarIndicadores(filtro, crudos, true);
    expect(r.vencimientos).toEqual({ vencidas: 1, por_vencer: 2, abiertas: 3 });
    expect(r.cumplimiento).toEqual({ aTiempo: 6, fueraDePlazo: 1, porcentaje: 85.7 });
    expect(r.tiempoResolucion).toEqual({ global: 12.3, porPrioridad: [{ codigo: 'ALTA', nombre: 'Alta', horas: 12.3 }] });
    expect(r.evolucion).toHaveLength(2);
  });
});
