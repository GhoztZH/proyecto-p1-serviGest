import React from 'react';
import { Progreso } from '../../../shared/components/atoms/Progreso.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import type { Indicadores } from '../services/dashboard.service.js';

/** Texto de un porcentaje del contrato (`null` = sin datos todavía). */
export const textoPorcentaje = (p: number | null): string => (p === null ? '—' : `${Number.isInteger(p) ? p : p.toFixed(1)}%`);

/** Horas promedio legibles: "5 h" o "2.5 días". */
export function textoHoras(h: number | null): string {
  if (h === null) return '—';
  if (h < 48) return `${Number.isInteger(h) ? h : h.toFixed(1)} h`;
  return `${(h / 24).toFixed(1)} días`;
}

export const KpiTarjeta: React.FC<{ etiqueta: string; cifra: React.ReactNode; detalle?: React.ReactNode }> = ({ etiqueta, cifra, detalle }) => (
  <Tarjeta>
    <div className="reportes__kpi">
      <span className="nota">{etiqueta}</span>
      <span className="reportes__cifra">{cifra}</span>
      {detalle && <span className="nota">{detalle}</span>}
    </div>
  </Tarjeta>
);

/** Barras horizontales de una distribución (estado o prioridad). */
export const Distribucion: React.FC<{
  titulo: string;
  filas: { codigo: string; nombre: string; total: number }[];
  tono?: (codigo: string) => 'rol' | 'alerta' | 'error' | 'pausa';
}> = ({ titulo, filas, tono }) => {
  const max = Math.max(1, ...filas.map((f) => f.total));
  return (
    <Tarjeta titulo={titulo}>
      <div className="reportes__barras">
        {filas.map((f) => (
          <div key={f.codigo} className="reportes__barra">
            <div className="fila-dato">
              <span className="fila-dato__etiqueta">{f.nombre}</span>
              <span className="fila-dato__valor">{f.total}</span>
            </div>
            <Progreso valor={f.total / max} tono={tono?.(f.codigo)} etiqueta={`${f.nombre}: ${f.total}`} />
          </div>
        ))}
      </div>
    </Tarjeta>
  );
};

/** Evolución diaria: columnas de solicitudes creadas y resueltas por día. */
export const Evolucion: React.FC<{ datos: Indicadores['evolucion'] }> = ({ datos }) => {
  const max = Math.max(1, ...datos.flatMap((d) => [d.creadas, d.resueltas]));
  const totalCreadas = datos.reduce((a, d) => a + d.creadas, 0);
  const totalResueltas = datos.reduce((a, d) => a + d.resueltas, 0);
  return (
    <Tarjeta titulo="Evolución diaria" extra={<span className="nota">{totalCreadas} creadas · {totalResueltas} resueltas</span>}>
      {totalCreadas + totalResueltas === 0 ? (
        <p className="nota">No hubo movimiento en este período.</p>
      ) : (
        <div className="evolucion" role="img" aria-label={`Evolución diaria: ${totalCreadas} solicitudes creadas y ${totalResueltas} resueltas`}>
          {datos.map((d) => (
            <div key={d.fecha} className="evolucion__dia" title={`${d.fecha}: ${d.creadas} creadas, ${d.resueltas} resueltas`}>
              <span className="evolucion__columna evolucion__columna--creadas" style={{ height: `${(d.creadas / max) * 100}%` }} />
              <span className="evolucion__columna evolucion__columna--resueltas" style={{ height: `${(d.resueltas / max) * 100}%` }} />
            </div>
          ))}
        </div>
      )}
      <div className="fila">
        <span className="leyenda"><span className="leyenda__punto leyenda__punto--creadas" aria-hidden="true" />Creadas</span>
        <span className="leyenda"><span className="leyenda__punto leyenda__punto--resueltas" aria-hidden="true" />Resueltas</span>
      </div>
    </Tarjeta>
  );
};

export const tonoEstado = (codigo: string) => (codigo === 'CANCELADA' ? 'error' : codigo === 'PENDIENTE_INFO' ? 'alerta' : 'rol');
export const tonoPrioridad = (codigo: string) => (codigo === 'CRITICA' ? 'error' : 'rol');
