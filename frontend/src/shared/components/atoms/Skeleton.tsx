import React from 'react';

/**
 * Esqueletos de carga (DS · Átomos · Skeleton).
 * Reservan el espacio y la forma del contenido real para que, al llegar los datos, la página no "salte".
 * Las formas son decorativas (aria-hidden); cada bloque anuncia "Cargando…" una sola vez a lectores de pantalla.
 */

type Medida = number | string;
const px = (v?: Medida) => (typeof v === 'number' ? `${v}px` : v);

export interface SkeletonProps {
  ancho?: Medida;
  alto?: Medida;
  /** Radio de borde; por defecto el del sistema de diseño. */
  radio?: Medida;
  className?: string;
}

/** Bloque animado (shimmer) de tamaño libre. */
export const Skeleton: React.FC<SkeletonProps> = ({ ancho = '100%', alto = 14, radio, className }) => (
  <span
    className={['skeleton', className].filter(Boolean).join(' ')}
    aria-hidden="true"
    style={{ width: px(ancho), height: px(alto), ...(radio !== undefined ? { borderRadius: px(radio) } : {}) }}
  />
);

/** Anuncio accesible, invisible, de que algo está cargando. */
export const AnuncioCargando: React.FC<{ texto?: string }> = ({ texto = 'Cargando…' }) => (
  <span className="solo-lectores" role="status">
    {texto}
  </span>
);

/** Envoltorio de una región que se está cargando (marca aria-busy y anuncia el estado). */
export const RegionCargando: React.FC<{ texto?: string; className?: string; children: React.ReactNode }> = ({ texto, className, children }) => (
  <div className={className} aria-busy="true">
    <AnuncioCargando texto={texto} />
    {children}
  </div>
);

/** Párrafo de varias líneas; la última es más corta. */
export const SkeletonTexto: React.FC<{ lineas?: number }> = ({ lineas = 3 }) => (
  <div className="skeleton-texto" aria-hidden="true">
    {Array.from({ length: lineas }, (_, i) => (
      <Skeleton key={i} alto={12} ancho={i === lineas - 1 && lineas > 1 ? '62%' : '100%'} />
    ))}
  </div>
);

/** Tarjeta con título y líneas de texto (misma superficie que `Tarjeta`). */
export const SkeletonTarjeta: React.FC<{ lineas?: number; alto?: Medida; titulo?: boolean }> = ({ lineas = 3, alto, titulo = true }) => (
  <div className="tarjeta skeleton-tarjeta" aria-hidden="true" style={alto ? { minHeight: px(alto) } : undefined}>
    {titulo && <Skeleton ancho="40%" alto={16} />}
    <SkeletonTexto lineas={lineas} />
  </div>
);

/** Fila de tarjetas de indicadores (KPI). */
export const SkeletonKpis: React.FC<{ cantidad?: number }> = ({ cantidad = 4 }) => (
  <div className="skeleton-kpis" aria-hidden="true">
    {Array.from({ length: cantidad }, (_, i) => (
      <div key={i} className="tarjeta skeleton-kpi">
        <Skeleton ancho="55%" alto={12} />
        <Skeleton ancho="40%" alto={34} radio={8} />
        <Skeleton ancho="70%" alto={12} />
      </div>
    ))}
  </div>
);

/** Encabezado de página (título + subtítulo) mientras carga. */
export const SkeletonEncabezado: React.FC = () => (
  <div className="skeleton-encabezado" aria-hidden="true">
    <Skeleton ancho={260} alto={28} radio={8} />
    <Skeleton ancho={380} alto={14} />
  </div>
);

/** Lista vertical de filas con avatar/punto y dos líneas (notificaciones, técnicos…). */
export const SkeletonLista: React.FC<{ filas?: number }> = ({ filas = 4 }) => (
  <div className="skeleton-lista" aria-hidden="true">
    {Array.from({ length: filas }, (_, i) => (
      <div key={i} className="skeleton-lista__fila">
        <Skeleton ancho={8} alto={8} radio={999} />
        <div className="skeleton-lista__textos">
          <Skeleton ancho={`${78 - (i % 3) * 14}%`} alto={13} />
          <Skeleton ancho="34%" alto={11} />
        </div>
      </div>
    ))}
  </div>
);

const ANCHOS = ['70%', '88%', '55%', '78%', '64%', '82%'];

/**
 * Filas de tabla en carga. Va dentro de `<tbody>`: mantiene el número de columnas de la tabla real,
 * así el encabezado no se mueve cuando llegan los datos.
 */
export const FilasSkeleton: React.FC<{ filas?: number; columnas: number; texto?: string }> = ({ filas = 5, columnas, texto = 'Cargando…' }) => (
  <>
    {Array.from({ length: filas }, (_, f) => (
      <tr key={f} className="fila-skeleton" aria-hidden={f === 0 ? undefined : 'true'}>
        {Array.from({ length: columnas }, (_, c) => (
          <td key={c}>
            {f === 0 && c === 0 && <AnuncioCargando texto={texto} />}
            <Skeleton alto={13} ancho={ANCHOS[(f + c * 2) % ANCHOS.length]} />
          </td>
        ))}
      </tr>
    ))}
  </>
);

/** Solo la forma de la tabla (sin anuncio): para componer dentro de otra región de carga. */
const FormaTabla: React.FC<{ filas: number; columnas: number }> = ({ filas, columnas }) => (
  <div className="tarjeta skeleton-tabla" aria-hidden="true">
    {Array.from({ length: filas }, (_, f) => (
      <div key={f} className="skeleton-tabla__fila" style={{ gridTemplateColumns: `repeat(${columnas}, minmax(0, 1fr))` }}>
        {Array.from({ length: columnas }, (_, c) => (
          <Skeleton key={c} alto={13} ancho={ANCHOS[(f + c * 2) % ANCHOS.length]} />
        ))}
      </div>
    ))}
  </div>
);

/** Tarjeta con una tabla en carga (para listados que ya muestran su propio encabezado). */
export const SkeletonTabla: React.FC<{ filas?: number; columnas?: number; texto?: string }> = ({ filas = 6, columnas = 5, texto }) => (
  <RegionCargando texto={texto}>
    <FormaTabla filas={filas} columnas={columnas} />
  </RegionCargando>
);

/** Pantalla de listado (encabezado + tabla) mientras llega la primera respuesta. */
export const SkeletonPagina: React.FC<{ filas?: number; columnas?: number; kpis?: number }> = ({ filas = 6, columnas = 5, kpis = 0 }) => (
  <RegionCargando className="pila">
    <SkeletonEncabezado />
    {kpis > 0 && <SkeletonKpis cantidad={kpis} />}
    <FormaTabla filas={filas} columnas={columnas} />
  </RegionCargando>
);

/** Pantalla de detalle (encabezado + pasos + dos columnas de tarjetas), p. ej. una solicitud. */
export const SkeletonDetalle: React.FC<{ texto?: string }> = ({ texto = 'Cargando…' }) => (
  <RegionCargando texto={texto} className="pila">
    <SkeletonEncabezado />
    <SkeletonTarjeta titulo={false} lineas={1} />
    <div className="columnas">
      <div className="pila">
        <SkeletonTarjeta lineas={4} />
        <SkeletonTarjeta lineas={5} />
      </div>
      <div className="pila">
        <SkeletonTarjeta lineas={3} />
        <SkeletonTarjeta lineas={2} />
      </div>
    </div>
  </RegionCargando>
);
