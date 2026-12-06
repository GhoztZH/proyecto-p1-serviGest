import React from 'react';
import { Pestanas } from '../../../shared/components/molecules/Pestanas.js';

export type VistaCatalogo = 'especialidades' | 'categorias' | 'prioridades' | 'parametros';

/** Pestañas de A9 · Catálogos y parámetros. Parámetros y Auditoría tienen su propia ruta. */
export const PestanasCatalogo: React.FC<{ activa: VistaCatalogo; alCambiar?: (v: VistaCatalogo) => void }> = ({ activa, alCambiar }) => (
  <Pestanas
    etiqueta="Catálogos y parámetros"
    activa={activa}
    alCambiar={(v) => alCambiar?.(v as VistaCatalogo)}
    pestanas={[
      { valor: 'especialidades', texto: 'Especialidades', href: activa === 'parametros' ? '/catalogs' : undefined },
      { valor: 'categorias', texto: 'Categorías', href: activa === 'parametros' ? '/catalogs?vista=categorias' : undefined },
      { valor: 'prioridades', texto: 'Prioridades y plazos', href: activa === 'parametros' ? '/catalogs?vista=prioridades' : undefined },
      { valor: 'parametros', texto: 'Parámetros', href: activa === 'parametros' ? undefined : '/parameters' },
      { valor: 'auditoria', texto: 'Auditoría', href: '/audit' },
    ]}
  />
);
