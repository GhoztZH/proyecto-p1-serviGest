import React, { useEffect, useState } from 'react';
import { RegionCargando, SkeletonTexto } from '../../../shared/components/atoms/Skeleton.js';
import { Badge } from '../../../shared/components/atoms/Badge.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import { clienteService } from '../services/cliente.service.js';
import type { ClienteConSedes } from '../types/cliente.types.js';
import '../clients.css';

interface MiEmpresaCardProps {
  clienteId: number | null;
}

/** Tarjeta "Mi empresa" para el perfil del rol CLIENTE (C5). */
export const MiEmpresaCard: React.FC<MiEmpresaCardProps> = ({ clienteId }) => {
  const [cliente, setCliente] = useState<ClienteConSedes | null>(null);
  const [cargando, setCargando] = useState(Boolean(clienteId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!clienteId) return;
    let vigente = true;
    clienteService
      .obtener(clienteId)
      .then((data) => {
        if (!vigente) return;
        setCliente(data);
        setError(null);
      })
      .catch((err) => {
        if (vigente) setError(mensajeDeError(err, 'No se pudo cargar la información de tu empresa'));
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, [clienteId]);

  if (!clienteId) {
    return (
      <Tarjeta titulo="Mi empresa">
        <p className="nota">Tu cuenta aún no tiene una empresa asociada.</p>
      </Tarjeta>
    );
  }

  return (
    <Tarjeta
      titulo="Mi empresa"
      extra={
        cliente ? (
          <Badge tone={cliente.activo ? 'success' : 'warning'}>{cliente.activo ? 'Activa' : 'Inactiva'}</Badge>
        ) : undefined
      }
    >
      {cargando ? (
        <RegionCargando texto="Cargando datos de la empresa…">
          <SkeletonTexto lineas={3} />
        </RegionCargando>
      ) : error ? (
        <Aviso tono="error">{error}</Aviso>
      ) : cliente ? (
        <div className="pila pila--md">
          <dl className="datos">
            <div>
              <dt>Razón social</dt>
              <dd>{cliente.razon_social}</dd>
            </div>
            <div>
              <dt>Identificación</dt>
              <dd>{cliente.identificacion}</dd>
            </div>
            <div>
              <dt>Correo empresarial</dt>
              <dd>{cliente.email}</dd>
            </div>
            <div>
              <dt>Teléfono</dt>
              <dd>{cliente.telefono ?? '—'}</dd>
            </div>
            <div>
              <dt>Dirección</dt>
              <dd>{cliente.direccion ?? '—'}</dd>
            </div>
          </dl>

          <hr className="tarjeta__divisor" />

          <div className="pila pila--sm">
            <span className="etiqueta">Sedes registradas ({cliente.sedes.length})</span>
            {cliente.sedes.length === 0 ? (
              <p className="nota">No tienes sedes registradas. Solicita al Administrador que agregue una.</p>
            ) : (
              cliente.sedes.map((sede) => (
                <div key={sede.id} className="sede-item">
                  <div className="sede-item__cabecera">
                    <span className="etiqueta">{sede.nombre}</span>
                    <Badge tone={sede.activo ? 'success' : 'warning'}>{sede.activo ? 'Activa' : 'Inactiva'}</Badge>
                  </div>
                  <span className="nota">{sede.direccion}</span>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </Tarjeta>
  );
};
