import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../shared/context/AuthContext';
import { api } from '../../../shared/api/client';
import { Button, ButtonLink } from '../../../shared/components/atoms/Button';
import { Field, SelectField, TextAreaField } from '../../../shared/components/atoms/Field';
import { Prioridad } from '../../../shared/components/atoms/Prioridad';
import { Aviso } from '../../../shared/components/molecules/Aviso';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta';
import { erroresDeCampos, mensajeDeError } from '../../../shared/utils/errores';
import { solicitudService } from '../services/solicitud.service';
import { leerPreferencias } from '../../settings/services/preferencias.js';
import { separarMatrizYSedes } from '../../clients/utils.js';
import { ArchivosElegidos, MAXIMO_ARCHIVOS, ZonaArchivos, motivoRechazo } from '../components/Adjuntos';
import type { SolicitudNueva } from '../types/solicitud.types';
import '../requests.css';

interface CatalogoItem {
  id: number;
  nombre: string;
  razon_social?: string;
  horas_plazo?: number;
  codigo?: string;
  orden?: number;
  activo?: boolean;
}

interface Sede {
  id: number;
  nombre: string;
  cliente_id: number;
  activo: boolean;
}

/** Dónde se atiende: la matriz del cliente o una de sus sedes. */
type Lugar = '' | 'MATRIZ' | 'SEDE';

type Formulario = {
  cliente_id: string;
  lugar: Lugar;
  sede_id: string;
  categoria_id: string;
  prioridad_id: string;
  equipo_afectado: string;
  titulo: string;
  descripcion: string;
};

const VACIO: Formulario = { cliente_id: '', lugar: '', sede_id: '', categoria_id: '', prioridad_id: '', equipo_afectado: '', titulo: '', descripcion: '' };

/** C2 · Nueva solicitud: formulario corto y guiado; a la derecha, cuánto tardará la atención. */
export function NuevaSolicitudPage() {
  const { user, role } = useAuth();
  const navigate = useNavigate();
  const esCliente = role === 'CLIENTE';

  const [clientes, setClientes] = useState<CatalogoItem[]>([]);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [sedesCargadas, setSedesCargadas] = useState(false);
  const [categorias, setCategorias] = useState<CatalogoItem[]>([]);
  const [prioridades, setPrioridades] = useState<CatalogoItem[]>([]);

  const [f, setF] = useState<Formulario>(VACIO);
  const [archivos, setArchivos] = useState<File[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});

  // Catálogos (módulos catalogs y clients).
  useEffect(() => {
    if (!esCliente) {
      api.get<{ data: CatalogoItem[] }>('/clientes').then((r) => setClientes(r.data.data ?? [])).catch(() => {});
    }
    api.get<{ data: CatalogoItem[] }>('/catalogos/categorias').then((r) => setCategorias(r.data.data ?? [])).catch(() => {});
    api.get<{ data: CatalogoItem[] }>('/catalogos/prioridades').then((r) => setPrioridades(r.data.data ?? [])).catch(() => {});
  }, [esCliente]);

  // Sedes del cliente. El lugar (matriz o sede) se elige siempre; solo se precarga la preferencia
  // explícita del cliente ("sede predeterminada" en Configuración), si sigue vigente.
  useEffect(() => {
    const clienteId = esCliente ? user?.clienteId : Number(f.cliente_id);
    setSedesCargadas(false);
    if (!clienteId) return;
    api
      .get<{ data: Sede[] }>(`/clientes/${clienteId}/sedes`)
      .then((r) => {
        const { matriz, sedes: otras } = separarMatrizYSedes(r.data.data ?? []);
        setSedes([...(matriz ? [matriz] : []), ...otras]);
        const pref = esCliente ? leerPreferencias(user?.id, 'CLIENTE').sedePredeterminada : '';
        if (pref && matriz && String(matriz.id) === pref) setF((prev) => (prev.lugar ? prev : { ...prev, lugar: 'MATRIZ' }));
        else if (pref && otras.some((o) => String(o.id) === pref)) setF((prev) => (prev.lugar ? prev : { ...prev, lugar: 'SEDE', sede_id: pref }));
      })
      .catch(() => setSedes([]))
      .finally(() => setSedesCargadas(true));
  }, [f.cliente_id, esCliente, user?.clienteId, user?.id]);

  const { matriz, sedes: otrasSedes } = separarMatrizYSedes(sedes);

  const cambiar = (campo: keyof Formulario) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const valor = e.target.value;
    setF((prev) => ({
      ...prev,
      [campo]: valor,
      ...(campo === 'cliente_id' ? { lugar: '' as Lugar, sede_id: '' } : {}),
      ...(campo === 'lugar' ? { sede_id: '' } : {}),
    }));
    if (campo === 'cliente_id') setSedes([]);
    setCampos((prev) => ({ ...prev, [campo]: '', ...(campo === 'lugar' ? { sede_id: '' } : {}) }));
  };

  const agregar = (nuevos: File[]) => {
    const rechazo = nuevos.map(motivoRechazo).find(Boolean);
    if (rechazo) {
      setError(rechazo);
      return;
    }
    setError(null);
    setArchivos((prev) => [...prev, ...nuevos].slice(0, MAXIMO_ARCHIVOS));
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const errores: Record<string, string> = {};
    if (!esCliente && !f.cliente_id) errores.cliente_id = 'Elige el cliente';
    if (!f.lugar) errores.lugar = 'Elige si la atención es en la matriz o en una sede';
    else if (f.lugar === 'SEDE' && !f.sede_id) errores.sede_id = 'Elige la sede';
    const sedeId = f.lugar === 'MATRIZ' ? matriz?.id : Number(f.sede_id);
    if (f.lugar && !sedeId) errores.lugar = 'No se encontró ese lugar. Recarga la página e inténtalo de nuevo';
    if (!f.categoria_id) errores.categoria_id = 'Elige la categoría';
    if (!f.prioridad_id) errores.prioridad_id = 'Elige la prioridad';
    if (f.equipo_afectado.trim().length < 2) errores.equipo_afectado = 'Indica el equipo o recurso afectado';
    if (f.titulo.trim().length < 5) errores.titulo = 'El título debe tener al menos 5 caracteres';
    if (f.descripcion.trim().length < 10) errores.descripcion = 'Cuéntanos un poco más (mínimo 10 caracteres)';
    setCampos(errores);
    if (Object.keys(errores).length) return;

    setEnviando(true);
    try {
      const datos: SolicitudNueva = {
        sede_id: sedeId!,
        categoria_id: Number(f.categoria_id),
        prioridad_id: Number(f.prioridad_id),
        titulo: f.titulo.trim(),
        descripcion: f.descripcion.trim(),
        equipo_afectado: f.equipo_afectado.trim(),
        ...(!esCliente && f.cliente_id ? { cliente_id: Number(f.cliente_id) } : {}),
      };
      const sol = await solicitudService.crear(datos, esCliente ? archivos : []);
      navigate(`/requests/${sol.id}`);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo enviar la solicitud'));
      const delServidor = erroresDeCampos(err);
      if (delServidor.sede_id && f.lugar === 'MATRIZ') delServidor.lugar = delServidor.sede_id;
      setCampos(delServidor);
      setEnviando(false);
    }
  };

  const prioridadesOrdenadas = [...prioridades].sort((a, b) => (b.orden ?? 0) - (a.orden ?? 0));

  return (
    <>
      <EncabezadoPagina titulo="Nueva solicitud" subtitulo="Cuéntanos qué necesitas y te avisaremos de cada avance" />

      <div className="columnas">
        <Tarjeta as="div">
          {error && <Aviso tono="error" titulo="Revisa la solicitud">{error}</Aviso>}

          {sedesCargadas && sedes.length === 0 && (esCliente || f.cliente_id) && (
            <Aviso tono="alerta" titulo="Sin matriz ni sedes registradas">
              {esCliente ? 'Tu empresa aún no tiene una matriz o sede registrada. Pide al administrador que la registre para poder crear solicitudes.' : 'Este cliente no tiene matriz ni sedes registradas. Regístralas en Clientes y sedes antes de crear la solicitud.'}
            </Aviso>
          )}

          <form className="pila" onSubmit={enviar} noValidate>
            {!esCliente && (
              <SelectField label="Cliente" value={f.cliente_id} onChange={cambiar('cliente_id')} error={campos.cliente_id} required>
                <option value="">Elige el cliente</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.razon_social ?? c.nombre}
                  </option>
                ))}
              </SelectField>
            )}

            <div className="rejilla-2">
              <SelectField
                label="Lugar de atención"
                value={f.lugar}
                onChange={cambiar('lugar')}
                error={campos.lugar}
                required
                disabled={!sedes.length}
              >
                <option value="">
                  {sedes.length ? 'Elige el lugar' : !esCliente && !f.cliente_id ? 'Elige primero el cliente' : sedesCargadas ? 'Sin lugares registrados' : 'Cargando…'}
                </option>
                {matriz && <option value="MATRIZ">Matriz</option>}
                {otrasSedes.length > 0 && <option value="SEDE">Sede</option>}
              </SelectField>
              {f.lugar === 'SEDE' && (
                <SelectField label="Sede" value={f.sede_id} onChange={cambiar('sede_id')} error={campos.sede_id} required>
                  <option value="">Elige la sede</option>
                  {otrasSedes.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.nombre}
                    </option>
                  ))}
                </SelectField>
              )}
              <SelectField label="Categoría" value={f.categoria_id} onChange={cambiar('categoria_id')} error={campos.categoria_id} required>
                <option value="">Elige la categoría</option>
                {categorias.filter((c) => c.activo !== false).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </SelectField>
              <SelectField label="Prioridad" value={f.prioridad_id} onChange={cambiar('prioridad_id')} error={campos.prioridad_id} required>
                <option value="">Elige la prioridad</option>
                {prioridades.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre ?? p.codigo}
                    {p.horas_plazo ? ` · ${p.horas_plazo} horas` : ''}
                  </option>
                ))}
              </SelectField>
              <Field
                label="Equipo afectado"
                value={f.equipo_afectado}
                onChange={cambiar('equipo_afectado')}
                error={campos.equipo_afectado}
                placeholder="Ej.: Split oficina 2"
                required
              />
            </div>

            <Field label="Título" value={f.titulo} onChange={cambiar('titulo')} error={campos.titulo} placeholder="Resume el problema en una frase" required />

            <TextAreaField
              label="Descripción"
              value={f.descripcion}
              onChange={cambiar('descripcion')}
              error={campos.descripcion}
              placeholder="Cuéntanos qué pasa, desde cuándo y qué esperas que se resuelva…"
              rows={4}
              required
            />

            {esCliente && (
            <div className="pila pila--sm">
              <span className="campo__etiqueta">Archivos adjuntos (opcional)</span>
              <ZonaArchivos alElegir={agregar} deshabilitada={enviando || archivos.length >= MAXIMO_ARCHIVOS} />
              <ArchivosElegidos archivos={archivos} alQuitar={(i) => setArchivos((prev) => prev.filter((_, j) => j !== i))} />
            </div>
            )}

            <div className="fila fila--fin">
              <ButtonLink to="/requests" variant="ghost">
                Cancelar
              </ButtonLink>
              <Button type="submit" disabled={enviando}>
                {enviando ? 'Enviando…' : 'Enviar solicitud'}
              </Button>
            </div>
          </form>
        </Tarjeta>

        <div className="pila">
          <Tarjeta titulo="Plazos según prioridad">
            {prioridadesOrdenadas.length ? (
              <div className="pila pila--sm">
                {prioridadesOrdenadas.map((p) => (
                  <div key={p.id} className="fila-dato">
                    <Prioridad codigo={p.codigo ?? p.nombre} texto={p.nombre} />
                    <span className="fila-dato__valor">{p.horas_plazo ? `${p.horas_plazo} horas` : '—'}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="nota">Los plazos aparecen cuando se carga el catálogo de prioridades.</p>
            )}
            <p className="nota">Elige “Crítica” solo si el problema detiene tu trabajo.</p>
          </Tarjeta>

          <Tarjeta titulo="¿Qué pasa después?">
            <ol className="pasos-numerados">
              {['Revisamos y aprobamos tu solicitud', 'Asignamos a un técnico', 'Recibes avisos en cada cambio'].map((texto, i) => (
                <li key={texto}>
                  <span className="pasos-numerados__numero">{i + 1}</span>
                  {texto}
                </li>
              ))}
            </ol>
          </Tarjeta>
        </div>
      </div>
    </>
  );
}
