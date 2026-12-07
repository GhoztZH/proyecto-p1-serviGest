import React, { useEffect, useState } from 'react';
import { FilasSkeleton } from '../../../shared/components/atoms/Skeleton.js';
import { useSearchParams } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { Badge } from '../../../shared/components/atoms/Badge.js';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Field } from '../../../shared/components/atoms/Field.js';
import { Prioridad } from '../../../shared/components/atoms/Prioridad.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { erroresDeCampos, mensajeDeError } from '../../../shared/utils/errores.js';
import { PanelCatalogo } from '../components/PanelCatalogo.js';
import { PestanasCatalogo, type VistaCatalogo } from '../components/PestanasCatalogo.js';
import { catalogoService } from '../services/catalogo.service.js';
import type { Categoria, Especialidad, PrioridadPlazo } from '../types/catalogo.types.js';

type Panel = { modo: 'vacio' } | { modo: 'crear' } | { modo: 'editar'; id: number };
const VISTAS: VistaCatalogo[] = ['especialidades', 'categorias', 'prioridades'];

/** A9 · Catálogos (Administrador): especialidades, categorías y plazos por prioridad. */
export const CatalogosPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const pedida = params.get('vista') as VistaCatalogo | null;
  const vista: VistaCatalogo = pedida && VISTAS.includes(pedida) ? pedida : 'especialidades';

  const [especialidades, setEspecialidades] = useState<Especialidad[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [prioridades, setPrioridades] = useState<PrioridadPlazo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [panel, setPanel] = useState<Panel>({ modo: 'vacio' });
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    Promise.all([catalogoService.especialidades(), catalogoService.categorias(), catalogoService.prioridades()])
      .then(([e, c, p]) => {
        if (!vigente) return;
        setEspecialidades(e);
        setCategorias(c);
        setPrioridades(p);
        setError(null);
      })
      .catch((err) => vigente && setError(mensajeDeError(err, 'No se pudieron cargar los catálogos')))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [version]);

  const cambiarVista = (v: VistaCatalogo) => {
    setPanel({ modo: 'vacio' });
    setAviso(null);
    setParams(v === 'especialidades' ? {} : { vista: v });
  };

  const recargar = (mensaje: string) => {
    setAviso(mensaje);
    setPanel({ modo: 'vacio' });
    setVersion((v) => v + 1);
  };

  const abrir = (p: Panel) => {
    setAviso(null);
    setPanel(p);
  };

  const elegido = panel.modo === 'editar' ? panel.id : null;
  const claseFila = (id: number) => (id === elegido ? 'tabla__fila--elegida' : undefined);
  const vacio = (columnas: number, texto: string) =>
    cargando ? (
      <FilasSkeleton filas={4} columnas={columnas} />
    ) : (
      <tr>
        <td colSpan={columnas} className="tabla__vacia">
          {texto}
        </td>
      </tr>
    );

  return (
    <>
      <EncabezadoPagina
        titulo="Catálogos y parámetros"
        subtitulo="Reglas de operación que usa el sistema para clasificar y calcular plazos"
        acciones={
          vista !== 'prioridades' && (
            <Button onClick={() => abrir({ modo: 'crear' })}>{vista === 'especialidades' ? '+ Nueva especialidad' : '+ Nueva categoría'}</Button>
          )
        }
      />
      <PestanasCatalogo activa={vista} alCambiar={cambiarVista} />
      {aviso && <Aviso tono="correcto">{aviso}</Aviso>}
      {error && (
        <Aviso tono="error" titulo="Error">
          {error}
        </Aviso>
      )}

      <div className="con-panel">
        <div className="con-panel__principal pila pila--md">
          <div className="tabla-contenedor">
            {vista === 'especialidades' && (
              <table className="tabla">
                <thead>
                  <tr>
                    <th scope="col">Especialidad</th>
                    <th scope="col">Descripción</th>
                    <th scope="col">Categorías</th>
                    <th scope="col">Técnicos</th>
                    <th scope="col">Estado</th>
                    <th scope="col">
                      <span className="solo-lectores">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {especialidades.length === 0
                    ? vacio(6, 'Aún no hay especialidades registradas.')
                    : especialidades.map((e) => (
                        <tr key={e.id} className={claseFila(e.id)}>
                          <td className="tabla__principal">{e.nombre}</td>
                          <td>{e.descripcion ?? '—'}</td>
                          <td>{e.total_categorias}</td>
                          <td>{e.total_tecnicos}</td>
                          <td>
                            <Badge tone={e.activo ? 'success' : 'warning'}>{e.activo ? 'Activa' : 'Inactiva'}</Badge>
                          </td>
                          <td>
                            <button type="button" className="enlace" aria-label={`Editar ${e.nombre}`} onClick={() => abrir({ modo: 'editar', id: e.id })}>
                              Editar
                            </button>
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            )}

            {vista === 'categorias' && (
              <table className="tabla">
                <thead>
                  <tr>
                    <th scope="col">Categoría</th>
                    <th scope="col">Especialidad</th>
                    <th scope="col">Solicitudes</th>
                    <th scope="col">Estado</th>
                    <th scope="col">
                      <span className="solo-lectores">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {categorias.length === 0
                    ? vacio(5, 'Aún no hay categorías registradas.')
                    : categorias.map((c) => (
                        <tr key={c.id} className={claseFila(c.id)}>
                          <td>
                            <span className="tabla__principal">{c.nombre}</span>
                            {c.descripcion && <div className="nota">{c.descripcion}</div>}
                          </td>
                          <td>
                            <Badge>{c.especialidad_nombre}</Badge>
                          </td>
                          <td>{c.total_solicitudes}</td>
                          <td>
                            <Badge tone={c.activo ? 'success' : 'warning'}>{c.activo ? 'Activa' : 'Inactiva'}</Badge>
                          </td>
                          <td>
                            <button type="button" className="enlace" aria-label={`Editar ${c.nombre}`} onClick={() => abrir({ modo: 'editar', id: c.id })}>
                              Editar
                            </button>
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            )}

            {vista === 'prioridades' && (
              <table className="tabla">
                <thead>
                  <tr>
                    <th scope="col">Prioridad</th>
                    <th scope="col">Plazo de atención</th>
                    <th scope="col">Orden</th>
                    <th scope="col">
                      <span className="solo-lectores">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {prioridades.length === 0
                    ? vacio(4, 'No hay prioridades.')
                    : prioridades.map((p) => (
                        <tr key={p.id} className={claseFila(p.id)}>
                          <td>
                            <Prioridad codigo={p.codigo} texto={p.nombre} />
                          </td>
                          <td>{p.horas_plazo} horas</td>
                          <td>{p.orden}</td>
                          <td>
                            <button type="button" className="enlace" aria-label={`Editar ${p.nombre}`} onClick={() => abrir({ modo: 'editar', id: p.id })}>
                              Editar
                            </button>
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <PanelLateral
          key={`${vista}-${panel.modo}-${elegido ?? ''}`}
          vista={vista}
          panel={panel}
          especialidades={especialidades}
          categorias={categorias}
          prioridades={prioridades}
          alCerrar={() => setPanel({ modo: 'vacio' })}
          alGuardar={recargar}
        />
      </div>
    </>
  );
};

function PanelLateral({
  vista,
  panel,
  especialidades,
  categorias,
  prioridades,
  alCerrar,
  alGuardar,
}: {
  vista: VistaCatalogo;
  panel: Panel;
  especialidades: Especialidad[];
  categorias: Categoria[];
  prioridades: PrioridadPlazo[];
  alCerrar: () => void;
  alGuardar: (mensaje: string) => void;
}) {
  if (panel.modo === 'vacio') {
    return (
      <aside className="panel-lateral">
        <Tarjeta as="div">
          <div className="estado-vacio">
            <BookOpen aria-hidden="true" />
            <span className="titulo-tarjeta">Nada elegido</span>
            <span>Pulsa “Editar” en una fila{vista !== 'prioridades' ? ' o crea un registro nuevo' : ''}.</span>
          </div>
        </Tarjeta>
      </aside>
    );
  }
  const id = panel.modo === 'editar' ? panel.id : null;

  if (vista === 'prioridades') {
    const prioridad = prioridades.find((p) => p.id === id);
    return prioridad ? <PanelPrioridad prioridad={prioridad} alCerrar={alCerrar} alGuardar={alGuardar} /> : null;
  }
  if (vista === 'especialidades') {
    const e = especialidades.find((x) => x.id === id) ?? null;
    return (
      <PanelCatalogo
        tipo="especialidad"
        elemento={e}
        guardar={(d) => (e ? catalogoService.actualizarEspecialidad(e.id, d) : catalogoService.crearEspecialidad(d))}
        eliminar={e ? () => catalogoService.eliminarEspecialidad(e.id) : undefined}
        alCerrar={alCerrar}
        alGuardar={alGuardar}
      />
    );
  }
  const c = categorias.find((x) => x.id === id) ?? null;
  return (
    <PanelCatalogo
      tipo="categoría"
      elemento={c}
      especialidades={especialidades}
      guardar={(d) => (c ? catalogoService.actualizarCategoria(c.id, d) : catalogoService.crearCategoria(d))}
      eliminar={c ? () => catalogoService.eliminarCategoria(c.id) : undefined}
      alCerrar={alCerrar}
      alGuardar={alGuardar}
    />
  );
}

function PanelPrioridad({ prioridad, alCerrar, alGuardar }: { prioridad: PrioridadPlazo; alCerrar: () => void; alGuardar: (m: string) => void }) {
  const [nombre, setNombre] = useState(prioridad.nombre);
  const [horas, setHoras] = useState(String(prioridad.horas_plazo));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    setCampos({});
    try {
      await catalogoService.actualizarPrioridad(prioridad.id, { nombre: nombre.trim(), horas_plazo: Number(horas) });
      alGuardar(`La prioridad ${nombre.trim()} ahora tiene un plazo de ${Number(horas)} horas.`);
    } catch (err) {
      setCampos(erroresDeCampos(err));
      setError(mensajeDeError(err, 'No se pudo guardar la prioridad'));
      setGuardando(false);
    }
  };

  return (
    <aside className="panel-lateral">
      <Tarjeta titulo={`Editar prioridad: ${prioridad.nombre}`} as="div">
        {error && <Aviso tono="error">{error}</Aviso>}
        <form className="pila pila--md" onSubmit={enviar} noValidate>
          <Field label="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} error={campos.nombre} required autoFocus />
          <Field
            label="Plazo de atención (horas)"
            type="number"
            min={1}
            max={720}
            value={horas}
            onChange={(e) => setHoras(e.target.value)}
            error={campos.horas_plazo}
            required
          />
          <p className="nota">El cambio se aplica a las solicitudes nuevas. Las existentes conservan su fecha límite.</p>
          <div className="panel-lateral__acciones">
            <Button variant="ghost" onClick={alCerrar} disabled={guardando}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </Button>
          </div>
        </form>
      </Tarjeta>
    </aside>
  );
}
