import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Avatar } from '../../../shared/components/atoms/Avatar.js';
import { Badge } from '../../../shared/components/atoms/Badge.js';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Interruptor } from '../../../shared/components/atoms/Interruptor.js';
import { Progreso } from '../../../shared/components/atoms/Progreso.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { Paginacion } from '../../../shared/components/molecules/Paginacion.js';
import { FilasSkeleton, SkeletonKpis } from '../../../shared/components/atoms/Skeleton.js';
import { Pestanas } from '../../../shared/components/molecules/Pestanas.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { useAuth } from '../../../shared/context/AuthContext.js';
import { useBusquedaDeUrl } from '../../../shared/hooks/useBusquedaDeUrl.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import { catalogoService } from '../../catalogs/services/catalogo.service.js';
import type { Especialidad } from '../../catalogs/types/catalogo.types.js';
import { PanelTecnico, type ModoPanelTecnico } from '../components/PanelTecnico.js';
import { tecnicoService } from '../services/tecnico.service.js';
import type { Tecnico } from '../types/tecnico.types.js';
import '../technicians.css';

const POR_PAGINA = 10;

interface Resumen {
  activos: number;
  inactivos: number;
  disponibles: number;
  enPausa: number;
  alLimite: number;
  promedio: number;
  maximoComun: number;
}

/** Indicadores de la cabecera calculados sobre todos los técnicos (hasta 100). */
function resumir(tecnicos: Tecnico[]): Resumen {
  const activos = tecnicos.filter((t) => t.activo);
  const carga = activos.reduce((s, t) => s + t.carga_actual, 0);
  const maximos = activos.map((t) => t.max_solicitudes_activas);
  return {
    activos: activos.length,
    inactivos: tecnicos.length - activos.length,
    disponibles: activos.filter((t) => t.disponible).length,
    enPausa: activos.filter((t) => !t.disponible).length,
    alLimite: activos.filter((t) => t.carga_actual >= t.max_solicitudes_activas).length,
    promedio: activos.length ? carga / activos.length : 0,
    maximoComun: maximos.length ? Math.max(...maximos) : 5,
  };
}

const formatoDecimal = (n: number) => n.toLocaleString('es-EC', { maximumFractionDigits: 1 });

/**
 * A5 · Técnicos (Administrador) y CO5 · Técnicos en consulta (Coordinador).
 * El ADMIN registra y edita fichas; el COORDINADOR solo consulta.
 */
export const TecnicosPage: React.FC = () => {
  const { user } = useAuth();
  const esAdmin = user?.rol === 'ADMIN';

  const [tecnicos, setTecnicos] = useState<Tecnico[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [pagina, setPagina] = useState(1);
  const [busqueda, setBusqueda] = useState('');
  const [busquedaAplicada, setBusquedaAplicada] = useState('');
  const [especialidad, setEspecialidad] = useState('');
  const [disponible, setDisponible] = useState<'' | 'true' | 'false'>('');
  const [version, setVersion] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  /** Los indicadores llegan con una petición aparte: se reserva su espacio hasta que responde. */
  const [resumenCargando, setResumenCargando] = useState(true);
  const [especialidades, setEspecialidades] = useState<Especialidad[]>([]);
  const [panel, setPanel] = useState<ModoPanelTecnico>({ modo: 'vacio' });
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    catalogoService.especialidades().then(setEspecialidades).catch(() => setEspecialidades([]));
  }, []);

  useBusquedaDeUrl(setBusqueda);

  useEffect(() => {
    const t = setTimeout(() => setBusquedaAplicada(busqueda.trim()), 300);
    return () => clearTimeout(t);
  }, [busqueda]);

  useEffect(() => {
    tecnicoService
      .listar({ page: 1, limit: 100 })
      .then((r) => setResumen(resumir(r.data)))
      .catch(() => setResumen(null))
      .finally(() => setResumenCargando(false));
  }, [version]);

  useEffect(() => {
    let vigente = true;
    tecnicoService
      .listar({
        page: pagina,
        limit: POR_PAGINA,
        q: busquedaAplicada || undefined,
        especialidad_id: especialidad ? Number(especialidad) : undefined,
        disponible: disponible === '' ? undefined : disponible === 'true',
      })
      .then((r) => {
        if (!vigente) return;
        setTecnicos(r.data);
        setTotal(r.meta.total);
        setTotalPaginas(Math.max(r.meta.totalPages, 1));
        setError(null);
      })
      .catch((err) => vigente && setError(mensajeDeError(err, 'No se pudieron cargar los técnicos')))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [pagina, busquedaAplicada, especialidad, disponible, version]);

  const recargar = (mensaje: string) => {
    setAviso(mensaje);
    setPanel({ modo: 'vacio' });
    setCargando(true);
    setVersion((v) => v + 1);
  };

  const cambiarDisponible = async (t: Tecnico, valor: boolean) => {
    setAviso(null);
    try {
      await tecnicoService.actualizar(t.id, { disponible: valor });
      recargar(`${t.nombre} ${valor ? 'ya recibe' : 'dejó de recibir'} nuevas asignaciones.`);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo cambiar la disponibilidad'));
    }
  };

  const elegido = panel.modo === 'editar' || panel.modo === 'ver' ? panel.tecnico.id : null;

  return (
    <>
      <EncabezadoPagina
        titulo={esAdmin ? 'Colaboradores' : 'Técnicos'}
        subtitulo={esAdmin ? 'Personal técnico: especialidades, carga y disponibilidad' : 'Consulta de especialidad, carga y disponibilidad · los edita el Administrador'}
        acciones={
          esAdmin && (
            <Button
              onClick={() => {
                setAviso(null);
                setPanel({ modo: 'crear' });
              }}
            >
              + Nuevo técnico
            </Button>
          )
        }
      />

      {esAdmin && (
        <Pestanas
          etiqueta="Colaboradores"
          activa="tecnicos"
          pestanas={[
            { valor: 'colaboradores', texto: 'Colaboradores', href: '/users' },
            { valor: 'tecnicos', texto: 'Fichas técnicas', contador: cargando && !tecnicos.length ? null : total },
          ]}
        />
      )}

      {!resumen && resumenCargando && <SkeletonKpis />}

      {resumen && (
        <div className="tecnico__kpis">
          <Tarjeta as="div" className="tecnico__kpi">
            <span className="nota">Técnicos activos</span>
            <span className="tecnico__cifra">{resumen.activos}</span>
            <span className="nota">{resumen.inactivos} inactivo{resumen.inactivos === 1 ? '' : 's'}</span>
          </Tarjeta>
          <Tarjeta as="div" className="tecnico__kpi">
            <span className="nota">Disponibles ahora</span>
            <span className="tecnico__cifra">{resumen.disponibles}</span>
            <span className="nota">{resumen.enPausa} en pausa</span>
          </Tarjeta>
          <Tarjeta as="div" className="tecnico__kpi">
            <span className="nota">En su límite de carga</span>
            <span className="tecnico__cifra">{resumen.alLimite}</span>
            <span className="nota">No reciben nuevas asignaciones</span>
          </Tarjeta>
          <Tarjeta as="div" className="tecnico__kpi">
            <span className="nota">Carga promedio</span>
            <span className="tecnico__cifra">
              {formatoDecimal(resumen.promedio)} de {resumen.maximoComun}
            </span>
            <span className="nota">Solicitudes activas por técnico</span>
          </Tarjeta>
        </div>
      )}

      {aviso && <Aviso tono="correcto">{aviso}</Aviso>}

      <div className="con-panel">
        <div className="con-panel__principal pila pila--md">
          <div className="filtros">
            <div className="filtros__buscar">
              <Search aria-hidden="true" />
              <label htmlFor="buscar-tecnicos" className="solo-lectores">
                Buscar técnicos
              </label>
              <input
                id="buscar-tecnicos"
                type="search"
                className="control"
                placeholder="Buscar por nombre, correo o cédula…"
                value={busqueda}
                onChange={(e) => {
                  setPagina(1);
                  setBusqueda(e.target.value);
                }}
              />
            </div>
            <select
              className="control"
              aria-label="Filtrar por especialidad"
              value={especialidad}
              onChange={(e) => {
                setCargando(true);
                setPagina(1);
                setEspecialidad(e.target.value);
              }}
            >
              <option value="">Especialidad: Todas</option>
              {especialidades.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
            </select>
            <select
              className="control"
              aria-label="Filtrar por disponibilidad"
              value={disponible}
              onChange={(e) => {
                setCargando(true);
                setPagina(1);
                setDisponible(e.target.value as '' | 'true' | 'false');
              }}
            >
              <option value="">Disponibilidad: Todas</option>
              <option value="true">Disponibles</option>
              <option value="false">En pausa</option>
            </select>
          </div>

          {error && (
            <Aviso tono="error" titulo="Error">
              {error}
            </Aviso>
          )}

          <div className={cargando && tecnicos.length ? 'tabla-contenedor recargando' : 'tabla-contenedor'} aria-busy={cargando}>
            <table className="tabla">
              <thead>
                <tr>
                  <th scope="col">Técnico</th>
                  <th scope="col">Especialidades</th>
                  <th scope="col">Carga</th>
                  <th scope="col">Disponible</th>
                  <th scope="col">
                    <span className="solo-lectores">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {cargando && !tecnicos.length ? (
                  <FilasSkeleton filas={6} columnas={5} texto="Cargando técnicos…" />
                ) : tecnicos.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="tabla__vacia">
                      No hay técnicos con estos filtros.
                    </td>
                  </tr>
                ) : (
                  tecnicos.map((t) => {
                    const alLimite = t.carga_actual >= t.max_solicitudes_activas;
                    return (
                      <tr key={t.id} className={t.id === elegido ? 'tabla__fila--elegida' : undefined}>
                        <td>
                          <div className="persona">
                            <Avatar size="s" />
                            <div className="persona__textos">
                              <span className="persona__nombre">{t.nombre}</span>
                              {!t.activo && <span className="nota">Inactivo</span>}
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="tecnico__chips">
                            {t.especialidades.map((e) => (
                              <Badge key={e.id}>{e.nombre}</Badge>
                            ))}
                          </div>
                        </td>
                        <td>
                          <div className="tecnico__carga">
                            <span>
                              {t.carga_actual} de {t.max_solicitudes_activas}
                            </span>
                            <Progreso
                              valor={t.carga_actual / t.max_solicitudes_activas}
                              tono={alLimite ? 'error' : 'rol'}
                              etiqueta={`Carga de ${t.nombre}`}
                            />
                          </div>
                        </td>
                        <td>
                          {esAdmin ? (
                            <Interruptor
                              activo={t.disponible}
                              alCambiar={(v) => cambiarDisponible(t, v)}
                              etiqueta={`Disponibilidad de ${t.nombre}`}
                              disabled={!t.activo}
                            />
                          ) : (
                            <Badge tone={t.disponible ? 'success' : 'neutral'}>{t.disponible ? 'Disponible' : 'En pausa'}</Badge>
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="enlace"
                            aria-label={`${esAdmin ? 'Editar' : 'Ver'} a ${t.nombre}`}
                            onClick={() => {
                              setAviso(null);
                              setPanel({ modo: 'ver', tecnico: t });
                            }}
                          >
                            {esAdmin ? 'Editar' : 'Ver'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <Paginacion
            ocultar={cargando && !tecnicos.length}
            pagina={pagina}
            totalPaginas={totalPaginas}
            mostrando={tecnicos.length}
            total={total}
            sufijo="técnicos"
            alCambiar={(p) => {
              setCargando(true);
              setPagina(p);
            }}
          />
        </div>

        <PanelTecnico
          key={panel.modo === 'vacio' || panel.modo === 'crear' ? panel.modo : `${panel.modo}-${panel.tecnico.id}`}
          estado={panel}
          especialidades={especialidades}
          alCerrar={() => setPanel({ modo: 'vacio' })}
          alGuardar={recargar}
          alEditar={esAdmin ? (t) => setPanel({ modo: 'editar', tecnico: t }) : undefined}
        />
      </div>
    </>
  );
};
