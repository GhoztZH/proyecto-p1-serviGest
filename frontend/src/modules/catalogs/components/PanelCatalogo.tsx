import React, { useState } from 'react';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Field, SelectField, TextAreaField } from '../../../shared/components/atoms/Field.js';
import { Interruptor } from '../../../shared/components/atoms/Interruptor.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { erroresDeCampos, mensajeDeError } from '../../../shared/utils/errores.js';
import type { DatosCatalogo, Especialidad } from '../types/catalogo.types.js';

export interface ElementoCatalogo {
  id: number;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
  especialidad_id?: number;
}

interface PanelCatalogoProps {
  /** "especialidad" o "categoría", para los textos. */
  tipo: string;
  elemento: ElementoCatalogo | null;
  /** Si se pasa, el formulario pide la especialidad (categorías). */
  especialidades?: Especialidad[];
  guardar: (datos: DatosCatalogo) => Promise<unknown>;
  eliminar?: () => Promise<unknown>;
  alCerrar: () => void;
  alGuardar: (mensaje: string) => void;
}

/** Formulario lateral de alta o edición para especialidades y categorías (A9). */
export const PanelCatalogo: React.FC<PanelCatalogoProps> = ({ tipo, elemento, especialidades, guardar, eliminar, alCerrar, alGuardar }) => {
  const [nombre, setNombre] = useState(elemento?.nombre ?? '');
  const [descripcion, setDescripcion] = useState(elemento?.descripcion ?? '');
  const [especialidadId, setEspecialidadId] = useState(elemento?.especialidad_id ? String(elemento.especialidad_id) : '');
  const [activo, setActivo] = useState(elemento?.activo ?? true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<{ titulo?: string; texto: string } | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    setCampos({});
    const datos: DatosCatalogo = { nombre: nombre.trim(), descripcion: descripcion.trim() || null };
    if (especialidades) datos.especialidad_id = Number(especialidadId);
    if (elemento) datos.activo = activo;
    try {
      await guardar(datos);
      alGuardar(elemento ? `Se guardaron los cambios de "${datos.nombre}".` : `Se creó la ${tipo} "${datos.nombre}".`);
    } catch (err) {
      setCampos(erroresDeCampos(err));
      setError({ texto: mensajeDeError(err, `No se pudo guardar la ${tipo}`) });
      setGuardando(false);
    }
  };

  const borrar = async () => {
    if (!eliminar || !elemento) return;
    setGuardando(true);
    setError(null);
    try {
      await eliminar();
      alGuardar(`Se eliminó la ${tipo} "${elemento.nombre}".`);
    } catch (err) {
      setError({ titulo: `No se puede eliminar la ${tipo} "${elemento.nombre}"`, texto: mensajeDeError(err, `No se pudo eliminar la ${tipo}`) });
      setGuardando(false);
    }
  };

  return (
    <aside className="panel-lateral">
      <Tarjeta titulo={elemento ? `Editar ${tipo}: ${elemento.nombre}` : `Nueva ${tipo}`} as="div">
        <form className="pila pila--md" onSubmit={enviar} noValidate>
          <Field label="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} error={campos.nombre} required autoFocus />
          <TextAreaField label="Descripción" rows={3} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} error={campos.descripcion} />
          {especialidades && (
            <SelectField
              label="Especialidad"
              value={especialidadId}
              onChange={(e) => setEspecialidadId(e.target.value)}
              error={campos.especialidad_id}
              helperText="Define qué técnicos pueden atender esta categoría."
              required
            >
              <option value="">Selecciona…</option>
              {especialidades
                .filter((e) => e.activo || String(e.id) === especialidadId)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nombre}
                  </option>
                ))}
            </SelectField>
          )}
          {elemento && (
            <div className="fila fila--entre">
              <label className="etiqueta" htmlFor={`catalogo-activo-${elemento.id}`}>
                Activa
              </label>
              <Interruptor id={`catalogo-activo-${elemento.id}`} activo={activo} alCambiar={setActivo} etiqueta={`${tipo} activa`} />
            </div>
          )}
          <div className="panel-lateral__acciones">
            <Button variant="ghost" onClick={alCerrar} disabled={guardando}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </Button>
          </div>
          {elemento && eliminar && (
            <button type="button" className="enlace" onClick={borrar} disabled={guardando}>
              Eliminar {tipo}
            </button>
          )}
        </form>
      </Tarjeta>
      {error && (
        <Aviso tono="error" titulo={error.titulo}>
          {error.texto}
        </Aviso>
      )}
    </aside>
  );
};
