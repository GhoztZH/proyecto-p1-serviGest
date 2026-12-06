import React, { useState } from 'react';
import { MapPin, Plus } from 'lucide-react';
import { Badge } from '../../../shared/components/atoms/Badge.js';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Field } from '../../../shared/components/atoms/Field.js';
import { Interruptor } from '../../../shared/components/atoms/Interruptor.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { erroresDeCampos, mensajeDeError } from '../../../shared/utils/errores.js';
import { clientService } from '../services/client.service.js';
import type { Sede } from '../types/client.types.js';
import '../clients.css';

interface PanelSedesProps {
  clienteId: number;
  sedes: Sede[];
  puedeEditar: boolean;
  alActualizar: (mensaje: string) => void;
}

/**
 * Listado y administración de sedes físicas de un cliente.
 * En modo solo lectura (COORDINADOR) omite todos los controles de edición.
 */
export const PanelSedes: React.FC<PanelSedesProps> = ({ clienteId, sedes, puedeEditar, alActualizar }) => {
  const [agregando, setAgregando] = useState(false);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [eliminandoId, setEliminandoId] = useState<number | null>(null);

  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState('');
  const [activo, setActivo] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});

  const limpiarFormulario = () => {
    setAgregando(false);
    setEditandoId(null);
    setNombre('');
    setDireccion('');
    setActivo(true);
    setError(null);
    setCampos({});
  };

  const iniciarEdicion = (sede: Sede) => {
    setEliminandoId(null);
    setAgregando(false);
    setEditandoId(sede.id);
    setNombre(sede.nombre);
    setDireccion(sede.direccion);
    setActivo(sede.activo);
    setError(null);
    setCampos({});
  };

  const guardarNueva = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCampos({});
    setGuardando(true);
    try {
      await clientService.crearSede(clienteId, { nombre: nombre.trim(), direccion: direccion.trim() });
      limpiarFormulario();
      alActualizar('Se agregó la sede correctamente.');
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo crear la sede'));
      setCampos(erroresDeCampos(err));
      setGuardando(false);
    }
  };

  const guardarEdicion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editandoId) return;
    setError(null);
    setCampos({});
    setGuardando(true);
    try {
      await clientService.actualizarSede(clienteId, editandoId, {
        nombre: nombre.trim(),
        direccion: direccion.trim(),
        activo,
      });
      limpiarFormulario();
      alActualizar('Se actualizó la sede correctamente.');
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo actualizar la sede'));
      setCampos(erroresDeCampos(err));
      setGuardando(false);
    }
  };

  const confirmarEliminar = async (sedeId: number) => {
    setError(null);
    setGuardando(true);
    try {
      await clientService.eliminarSede(clienteId, sedeId);
      setEliminandoId(null);
      alActualizar('Se eliminó la sede correctamente.');
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo eliminar la sede'));
      setEliminandoId(null);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Tarjeta
      titulo={`Sedes (${sedes.length})`}
      as="div"
      extra={
        puedeEditar && !agregando ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              limpiarFormulario();
              setEliminandoId(null);
              setAgregando(true);
            }}
          >
            <Plus aria-hidden="true" />
            Agregar sede
          </Button>
        ) : undefined
      }
    >
      <div className="pila pila--sm">
        {error && <Aviso tono="error">{error}</Aviso>}

        {puedeEditar && agregando && (
          <form className="sede-form-inline" onSubmit={guardarNueva}>
            <Field
              label="Nombre de la sede"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              error={campos.nombre}
              placeholder="Ej.: Sucursal Norte"
              required
              autoFocus
            />
            <Field
              label="Dirección"
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              error={campos.direccion}
              placeholder="Av. Francisco de Orellana…"
              required
            />
            <div className="fila fila--fin">
              <Button variant="ghost" size="sm" onClick={limpiarFormulario} disabled={guardando}>
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={guardando}>
                {guardando ? 'Guardando…' : 'Guardar sede'}
              </Button>
            </div>
          </form>
        )}

        {sedes.length === 0 ? (
          <div className="estado-vacio">
            <MapPin aria-hidden="true" />
            <span>No hay sedes registradas para este cliente.</span>
          </div>
        ) : (
          sedes.map((sede) =>
            puedeEditar && editandoId === sede.id ? (
              <form key={sede.id} className="sede-form-inline" onSubmit={guardarEdicion}>
                <Field
                  label="Nombre de la sede"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  error={campos.nombre}
                  required
                />
                <Field
                  label="Dirección"
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  error={campos.direccion}
                  required
                />
                <div className="fila fila--entre">
                  <label className="etiqueta" htmlFor={`sede-activa-${sede.id}`}>
                    Sede activa
                  </label>
                  <Interruptor id={`sede-activa-${sede.id}`} activo={activo} alCambiar={setActivo} etiqueta="Sede activa" />
                </div>
                <div className="fila fila--fin">
                  <Button variant="ghost" size="sm" onClick={limpiarFormulario} disabled={guardando}>
                    Cancelar
                  </Button>
                  <Button type="submit" size="sm" disabled={guardando}>
                    {guardando ? 'Guardando…' : 'Guardar'}
                  </Button>
                </div>
              </form>
            ) : (
              <div key={sede.id} className="sede-item">
                <div className="sede-item__cabecera">
                  <span className="etiqueta">{sede.nombre}</span>
                  <Badge tone={sede.activo ? 'success' : 'warning'}>{sede.activo ? 'Activa' : 'Inactiva'}</Badge>
                </div>
                <span className="nota">{sede.direccion}</span>

                {puedeEditar && eliminandoId === sede.id ? (
                  <Aviso
                    tono="alerta"
                    titulo={`¿Eliminar "${sede.nombre}"?`}
                    accion={
                      <div className="fila">
                        <Button variant="ghost" size="sm" onClick={() => setEliminandoId(null)} disabled={guardando}>
                          No
                        </Button>
                        <Button variant="danger" size="sm" onClick={() => confirmarEliminar(sede.id)} disabled={guardando}>
                          Sí, eliminar
                        </Button>
                      </div>
                    }
                  >
                    Solo se eliminará si no tiene solicitudes.
                  </Aviso>
                ) : (
                  puedeEditar && (
                    <div className="sede-item__acciones">
                      <button type="button" className="enlace" onClick={() => iniciarEdicion(sede)}>
                        Editar
                      </button>
                      <button
                        type="button"
                        className="enlace"
                        onClick={() => {
                          setError(null);
                          setEliminandoId(sede.id);
                        }}
                      >
                        Eliminar
                      </button>
                    </div>
                  )
                )}
              </div>
            ),
          )
        )}
      </div>
    </Tarjeta>
  );
};
