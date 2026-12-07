import React, { useEffect, useState } from 'react';
import { RegionCargando, SkeletonTarjeta } from '../../../shared/components/atoms/Skeleton.js';
import { Link } from 'react-router-dom';
import { Badge } from '../../../shared/components/atoms/Badge.js';
import { Progreso } from '../../../shared/components/atoms/Progreso.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import { tecnicoService } from '../services/tecnico.service.js';
import type { Tecnico } from '../types/tecnico.types.js';
import '../technicians.css';

/** Tono de la barra: en pausa si no está disponible, alerta si llegó a su límite. */
export function tonoCarga(t: Pick<Tecnico, 'disponible' | 'carga_actual' | 'max_solicitudes_activas'>): 'rol' | 'alerta' | 'pausa' {
  if (!t.disponible) return 'pausa';
  return t.carga_actual >= t.max_solicitudes_activas ? 'alerta' : 'rol';
}

/** CO4 · Carga del equipo: solicitudes activas por técnico (0 a su máximo). */
export const CargaEquipoPage: React.FC = () => {
  const [tecnicos, setTecnicos] = useState<Tecnico[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    tecnicoService
      .listar({ activo: true, limit: 100, page: 1 })
      .then((p) => setTecnicos([...p.data].sort((a, b) => b.carga_actual / b.max_solicitudes_activas - a.carga_actual / a.max_solicitudes_activas)))
      .catch((err) => setError(mensajeDeError(err, 'No se pudo cargar la carga del equipo')));
  }, []);

  const encabezado = <EncabezadoPagina titulo="Carga del equipo" subtitulo="Solicitudes activas por técnico, de mayor a menor ocupación" />;
  if (error) return <>{encabezado}<Aviso tono="error">{error}</Aviso></>;
  if (!tecnicos) {
    return (
      <>
        {encabezado}
        <RegionCargando texto="Cargando equipo…">
          <SkeletonTarjeta lineas={6} />
        </RegionCargando>
      </>
    );
  }

  const alLimite = tecnicos.filter((t) => t.disponible && t.carga_actual >= t.max_solicitudes_activas).length;
  const conCupo = tecnicos.filter((t) => t.disponible && t.carga_actual < t.max_solicitudes_activas).length;

  return (
    <>
      {encabezado}
      <div className="pila">
        {alLimite > 0 && <Aviso tono="alerta">{alLimite === 1 ? '1 técnico está en su límite de carga' : `${alLimite} técnicos están en su límite de carga`}.</Aviso>}
        <Tarjeta titulo="Técnicos" extra={<span className="nota">{conCupo} con cupo disponible</span>}>
          {tecnicos.length === 0 ? (
            <p className="nota">No hay técnicos activos.</p>
          ) : (
            <ul className="pila pila--md" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {tecnicos.map((t) => (
                <li key={t.id} className="pila pila--sm">
                  <div className="fila fila--entre">
                    <span className="fila">
                      <strong>{t.nombre}</strong>
                      {!t.disponible && <Badge tone="warning">No disponible</Badge>}
                    </span>
                    <span className="fila-dato__valor">{t.carga_actual} de {t.max_solicitudes_activas}</span>
                  </div>
                  <Progreso
                    valor={t.carga_actual / t.max_solicitudes_activas}
                    tono={tonoCarga(t)}
                    etiqueta={`${t.nombre}: ${t.carga_actual} de ${t.max_solicitudes_activas} solicitudes activas`}
                  />
                  <span className="nota">{t.especialidades.map((e) => e.nombre).join(' · ') || 'Sin especialidades'}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="nota">Para asignar una solicitud, ábrela desde la <Link className="enlace" to="/requests">bandeja</Link>.</p>
        </Tarjeta>
      </div>
    </>
  );
};
