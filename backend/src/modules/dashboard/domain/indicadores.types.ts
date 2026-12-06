/** Filtros ya resueltos (con valores por defecto y alcance del rol aplicados). */
export interface FiltroIndicadores {
  /** Fechas calendario YYYY-MM-DD en la zona horaria del negocio, inclusivas. */
  desde: string;
  hasta: string;
  categoriaId?: number;
  prioridadId?: number;
  clienteId?: number;
  tecnicoId?: number;
  zonaHoraria: string;
  /** Porcentaje del plazo restante bajo el cual una solicitud abierta está "por vencer". */
  umbralPorVencerPct: number;
}

export interface FilaEstado { codigo: string; nombre: string; total: number }
export interface FilaPrioridad { codigo: string; nombre: string; total: number }
export interface FilaCarga { nombre: string; activas: number; maximo: number; resueltas: number }
export interface FilaTiempo { codigo: string; nombre: string; horas: number; total: number }
export interface FilaEvolucion { fecha: string; total: number }

/** Resultado de las consultas agregadas, sin interpretar. */
export interface DatosCrudos {
  porEstado: FilaEstado[];
  porPrioridad: FilaPrioridad[];
  cargaPorTecnico: FilaCarga[];
  tiempos: FilaTiempo[];
  aTiempo: number;
  fueraDePlazo: number;
  vencidas: number;
  porVencer: number;
  abiertas: number;
  creadasPorDia: FilaEvolucion[];
  resueltasPorDia: FilaEvolucion[];
}

export interface Indicadores {
  filtros: { desde: string; hasta: string; categoria_id: number | null; prioridad_id: number | null; cliente_id: number | null; tecnico_id: number | null };
  resumen: { total: number; abiertas: number; resueltas: number; cerradas: number; canceladas: number };
  porEstado: FilaEstado[];
  porPrioridad: FilaPrioridad[];
  cargaPorTecnico: FilaCarga[];
  tiempoResolucion: { global: number | null; porPrioridad: { codigo: string; nombre: string; horas: number }[] };
  cumplimiento: { aTiempo: number; fueraDePlazo: number; porcentaje: number | null };
  vencimientos: { vencidas: number; por_vencer: number; abiertas: number };
  evolucion: { fecha: string; creadas: number; resueltas: number }[];
}

export interface IndicadoresRepository {
  consultar(filtro: FiltroIndicadores): Promise<DatosCrudos>;
}
