import React, { useEffect, useState } from 'react';
import { RegionCargando, SkeletonTexto } from '../../../shared/components/atoms/Skeleton.js';
import { Link } from 'react-router-dom';
import { Badge } from '../../../shared/components/atoms/Badge.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import { tecnicoService } from '../services/tecnico.service.js';
import type { Tecnico } from '../types/tecnico.types.js';
import '../technicians.css';

interface PerfilTecnicoTarjetaProps {
  tecnico: Tecnico;
  /** Muestra el enlace "Cambiar en Disponibilidad" (T5 · Mi perfil). */
  conEnlace?: boolean;
}

/** Tarjeta "Perfil técnico" (T5): especialidades, capacidad y disponibilidad. */
export const PerfilTecnicoTarjeta: React.FC<PerfilTecnicoTarjetaProps> = ({ tecnico, conEnlace = false }) => (
  <Tarjeta titulo="Perfil técnico" extra={<span className="nota">Lo define el administrador</span>}>
    <div className="pila pila--sm">
      <span className="nota">Especialidades</span>
      {tecnico.especialidades.length > 0 ? (
        <div className="tecnico__chips">
          {tecnico.especialidades.map((e) => (
            <Badge key={e.id}>{e.nombre}</Badge>
          ))}
        </div>
      ) : (
        <span className="nota">Sin especialidades registradas</span>
      )}
    </div>
    <hr className="tarjeta__divisor" />
    <div className="pila pila--sm">
      <div className="fila-dato">
        <span className="fila-dato__etiqueta">Solicitudes simultáneas</span>
        <span className="fila-dato__valor">Hasta {tecnico.max_solicitudes_activas}</span>
      </div>
      <div className="fila-dato">
        <span className="fila-dato__etiqueta">Disponible para asignaciones</span>
        <Badge tone={tecnico.disponible ? 'success' : 'neutral'}>{tecnico.disponible ? 'Sí' : 'No'}</Badge>
      </div>
      {conEnlace && (
        <Link className="enlace" to="/availability">
          Cambiar en Disponibilidad
        </Link>
      )}
    </div>
  </Tarjeta>
);

/** Carga la ficha del técnico y muestra su tarjeta (usada en Mi perfil). */
export const FichaTecnicaTarjeta: React.FC<{ tecnicoId: number | null }> = ({ tecnicoId }) => {
  const [tecnico, setTecnico] = useState<Tecnico | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (tecnicoId === null) return;
    let cancelado = false;
    tecnicoService
      .obtener(tecnicoId)
      .then((t) => { if (!cancelado) setTecnico(t); })
      .catch((err) => { if (!cancelado) setError(mensajeDeError(err, 'No se pudo cargar tu ficha de técnico')); });
    return () => { cancelado = true; };
  }, [tecnicoId]);

  if (tecnicoId === null) {
    return (
      <Tarjeta titulo="Perfil técnico">
        <p className="nota">Tu cuenta no tiene una ficha de técnico. Pide al administrador que la registre.</p>
      </Tarjeta>
    );
  }
  if (error) {
    return (
      <Tarjeta titulo="Perfil técnico">
        <Aviso tono="error">{error}</Aviso>
      </Tarjeta>
    );
  }
  if (!tecnico) {
    return (
      <Tarjeta titulo="Perfil técnico">
        <RegionCargando texto="Cargando tu ficha…">
          <SkeletonTexto lineas={3} />
        </RegionCargando>
      </Tarjeta>
    );
  }
  return <PerfilTecnicoTarjeta tecnico={tecnico} conEnlace />;
};
