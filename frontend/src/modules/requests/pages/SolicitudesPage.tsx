import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useAuth } from '../../../shared/context/AuthContext';
import type { Rol } from '../../../shared/types/api';
import { ButtonLink } from '../../../shared/components/atoms/Button';
import { Prioridad } from '../../../shared/components/atoms/Prioridad';
import { Aviso } from '../../../shared/components/molecules/Aviso';
import { Pestanas } from '../../../shared/components/molecules/Pestanas';
import { Paginacion } from '../../../shared/components/molecules/Paginacion';
import { FilasSkeleton } from '../../../shared/components/atoms/Skeleton.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina';
import { useBusquedaDeUrl } from '../../../shared/hooks/useBusquedaDeUrl.js';
import { mensajeDeError } from '../../../shared/utils/errores';
import { solicitudService } from '../services/solicitud.service';
import { EstadoBadge, PlazoBadge } from '../components/EstadoSolicitud';
import type { FiltroSolicitudes, Pagina, Solicitud } from '../types/solicitud.types';
import '../requests.css';

const POR_PAGINA = 20;
const ABIERTAS = 'REGISTRADA,APROBADA,ASIGNADA,EN_PROCESO,PENDIENTE_INFO';

interface Vista {
  valor: string;
  texto: string;
  estado: string;
}

type Columna = 'cliente' | 'sede' | 'tecnico' | 'plazo' | 'creada' | 'accion';

interface ConfigRol {
  titulo: string;
  subtitulo: (total: number | null) => string;
  /** Pestañas (gestión y técnico) o selector de estado (cliente). */
  vistas: Vista[];
  comoSelector?: boolean;
  vistaInicial: string;
  columnas: Columna[];
  ordenInicial?: FiltroSolicitudes['orden'];
}

const VISTAS_GESTION: Vista[] = [
  { valor: 'aprobar', texto: 'Por aprobar', estado: 'REGISTRADA' },
  { valor: 'curso', texto: 'En curso', estado: 'APROBADA,ASIGNADA,EN_PROCESO' },
  { valor: 'info', texto: 'Pendiente de información', estado: 'PENDIENTE_INFO' },
  { valor: 'resueltas', texto: 'Resueltas', estado: 'RESUELTA' },
  { valor: 'cerradas', texto: 'Cerradas', estado: 'CERRADA' },
  { valor: 'todas', texto: 'Todas', estado: '' },
];

/** Configuración por rol: A2 (Admin), CO2 (Coordinador), T2 (Técnico), C1 (Cliente). */
const CONFIG: Record<Rol, ConfigRol> = {
  ADMIN: {
    titulo: 'Solicitudes',
    subtitulo: () => 'Consulta y auditoría de todo el flujo · aprobar y asignar lo hace el Coordinador',
    vistas: VISTAS_GESTION,
    vistaInicial: 'todas',
    columnas: ['cliente', 'tecnico', 'plazo', 'accion'],
  },
  COORDINADOR: {
    titulo: 'Solicitudes',
    subtitulo: () => 'Tu cola de trabajo: aprueba, prioriza, asigna y da seguimiento',
    vistas: VISTAS_GESTION,
    vistaInicial: 'aprobar',
    columnas: ['cliente', 'tecnico', 'plazo', 'accion'],
    ordenInicial: 'vencimiento',
  },
  TECNICO: {
    titulo: 'Mis solicitudes',
    subtitulo: () => 'Solo se muestran las que tienes asignadas',
    vistas: [
      { valor: 'asignadas', texto: 'Asignadas', estado: 'ASIGNADA' },
      { valor: 'proceso', texto: 'En proceso', estado: 'EN_PROCESO' },
      { valor: 'info', texto: 'Pendiente de información', estado: 'PENDIENTE_INFO' },
      { valor: 'resueltas', texto: 'Resueltas', estado: 'RESUELTA,CERRADA' },
    ],
    vistaInicial: 'asignadas',
    columnas: ['cliente', 'plazo'],
    ordenInicial: 'vencimiento',
  },
  CLIENTE: {
    titulo: 'Mis solicitudes',
    subtitulo: (total) => (total == null ? 'Todo lo que has pedido y su estado' : `${total} solicitud${total === 1 ? '' : 'es'}`),
    vistas: [
      { valor: 'todas', texto: 'Estado: Todos', estado: '' },
      { valor: 'abiertas', texto: 'Abiertas', estado: ABIERTAS },
      { valor: 'respuesta', texto: 'Falta tu respuesta', estado: 'PENDIENTE_INFO' },
      { valor: 'resueltas', texto: 'Resueltas', estado: 'RESUELTA' },
      { valor: 'cerradas', texto: 'Cerradas', estado: 'CERRADA' },
      { valor: 'canceladas', texto: 'Canceladas', estado: 'CANCELADA' },
    ],
    comoSelector: true,
    vistaInicial: 'todas',
    columnas: ['sede', 'creada'],
  },
};

const PRIORIDADES = [
  { codigo: 'CRITICA', texto: 'Crítica' },
  { codigo: 'ALTA', texto: 'Alta' },
  { codigo: 'MEDIA', texto: 'Media' },
  { codigo: 'BAJA', texto: 'Baja' },
];

function formatoFecha(fecha: string): string {
  return new Intl.DateTimeFormat('es-EC', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(fecha));
}

/** Avisos de la cabecera: lo que requiere atención del coordinador o del cliente. */
interface Pendientes {
  porAprobar?: number;
  criticasPorAprobar?: number;
  esperandoCliente?: Solicitud[];
  totalEsperandoCliente?: number;
}

export function SolicitudesPage() {
  const { role } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const config = CONFIG[role ?? 'CLIENTE'];

  const vistaActual = searchParams.get('vista') ?? config.vistaInicial;
  const vista = config.vistas.find((v) => v.valor === vistaActual) ?? config.vistas[0]!;
  const paginaActual = Math.max(Number(searchParams.get('page') ?? '1') || 1, 1);

  const [q, setQ] = useState('');
  const [qAplicada, setQAplicada] = useState('');
  const [prioridad, setPrioridad] = useState('');
  const [orden, setOrden] = useState<FiltroSolicitudes['orden'] | ''>(config.ordenInicial ?? '');

  const [pagina, setPagina] = useState<Pagina<Solicitud> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [contadores, setContadores] = useState<Record<string, number>>({});
  const [pendientes, setPendientes] = useState<Pendientes>({});

  useBusquedaDeUrl(setQ);

  useEffect(() => {
    const t = setTimeout(() => setQAplicada(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  // Página actual de resultados.
  useEffect(() => {
    let vigente = true;
    solicitudService
      .listar({
        page: paginaActual,
        limit: POR_PAGINA,
        estado: vista.estado || undefined,
        q: qAplicada || undefined,
        prioridad: prioridad || undefined,
        orden: orden || undefined,
      })
      .then((p) => {
        if (vigente) {
          setPagina(p);
          setError(null);
        }
      })
      .catch((e) => {
        if (vigente) setError(mensajeDeError(e, 'No se pudieron cargar las solicitudes'));
      });
    return () => {
      vigente = false;
    };
  }, [vista.estado, paginaActual, qAplicada, prioridad, orden]);

  // Contadores de las pestañas y avisos de la cabecera.
  useEffect(() => {
    let vigente = true;
    const contar = (estado: string, extra: FiltroSolicitudes = {}) =>
      solicitudService.contar({ estado: estado || undefined, ...extra }).catch(() => null);

    if (!config.comoSelector) {
      Promise.all(config.vistas.map((v) => contar(v.estado))).then((totales) => {
        if (!vigente) return;
        const mapa: Record<string, number> = {};
        config.vistas.forEach((v, i) => {
          const total = totales[i];
          if (typeof total === 'number') mapa[v.valor] = total;
        });
        setContadores(mapa);
      });
    }

    if (role === 'COORDINADOR') {
      Promise.all([contar('REGISTRADA'), contar('REGISTRADA', { prioridad: 'CRITICA' })]).then(([porAprobar, criticas]) => {
        if (vigente) setPendientes({ porAprobar: porAprobar ?? 0, criticasPorAprobar: criticas ?? 0 });
      });
    }

    if (role === 'CLIENTE') {
      solicitudService
        .listar({ estado: 'PENDIENTE_INFO', limit: 3, page: 1 })
        .then((p) => {
          if (vigente) setPendientes({ esperandoCliente: p.data, totalEsperandoCliente: p.meta.total });
        })
        .catch(() => undefined);
    }

    return () => {
      vigente = false;
    };
  }, [role, config]);

  const cambiarVista = (valor: string) => setSearchParams({ vista: valor });
  const cambiarPagina = (p: number) => setSearchParams({ vista: vistaActual, page: String(p) });
  const reiniciarPagina = () => {
    if (paginaActual !== 1) setSearchParams({ vista: vistaActual });
  };

  const total = pagina?.meta.total ?? null;
  const columnas = new Set(config.columnas);
  const totalColumnas = 4 + columnas.size;
  const cargando = !pagina && !error;

  const textoAccion = (s: Solicitud) => (role === 'COORDINADOR' && (s.estado === 'REGISTRADA' || s.estado === 'APROBADA') ? 'Revisar' : 'Ver');

  return (
    <>
      <EncabezadoPagina
        titulo={config.titulo}
        subtitulo={config.subtitulo(role === 'CLIENTE' ? total : null)}
        acciones={
          role === 'CLIENTE' ? (
            <ButtonLink to="/requests/new">+ Nueva solicitud</ButtonLink>
          ) : undefined
        }
      />

      {role === 'COORDINADOR' && (pendientes.porAprobar ?? 0) > 0 && (
        <Aviso tono="alerta" titulo={`${pendientes.porAprobar} solicitud${pendientes.porAprobar === 1 ? ' espera' : 'es esperan'} aprobación`}>
          {(pendientes.criticasPorAprobar ?? 0) > 0
            ? `${pendientes.criticasPorAprobar} ${pendientes.criticasPorAprobar === 1 ? 'es crítica' : 'son críticas'}. Revísalas primero.`
            : 'Revísalas en la pestaña "Por aprobar", ordenadas por plazo.'}
        </Aviso>
      )}

      {role === 'CLIENTE' && pendientes.esperandoCliente?.[0] && (
        <Aviso
          tono="alerta"
          titulo={
            (pendientes.totalEsperandoCliente ?? 1) === 1
              ? 'Una solicitud necesita tu respuesta'
              : `${pendientes.totalEsperandoCliente} solicitudes necesitan tu respuesta`
          }
          accion={
            <ButtonLink to={`/requests/${pendientes.esperandoCliente[0].id}`} variant="secondary">
              Responder ahora
            </ButtonLink>
          }
        >
          {pendientes.esperandoCliente[0].codigo} espera que respondas lo que pidió el técnico.
        </Aviso>
      )}

      {!config.comoSelector && (
        <Pestanas
          etiqueta="Estado de las solicitudes"
          activa={vista.valor}
          alCambiar={cambiarVista}
          pestanas={config.vistas.map((v) => ({ valor: v.valor, texto: v.texto, contador: contadores[v.valor] ?? null }))}
        />
      )}

      <div className="filtros">
        <div className="filtros__buscar">
          <Search aria-hidden="true" />
          <label htmlFor="buscar-solicitudes" className="solo-lectores">
            Buscar solicitudes
          </label>
          <input
            id="buscar-solicitudes"
            type="search"
            className="control"
            placeholder="Buscar por código o título…"
            value={q}
            onChange={(e) => {
              reiniciarPagina();
              setQ(e.target.value);
            }}
          />
        </div>
        {config.comoSelector && (
          <select className="control" aria-label="Filtrar por estado" value={vista.valor} onChange={(e) => cambiarVista(e.target.value)}>
            {config.vistas.map((v) => (
              <option key={v.valor} value={v.valor}>
                {v.texto}
              </option>
            ))}
          </select>
        )}
        <select
          className="control"
          aria-label="Filtrar por prioridad"
          value={prioridad}
          onChange={(e) => {
            reiniciarPagina();
            setPrioridad(e.target.value);
          }}
        >
          <option value="">Prioridad: Todas</option>
          {PRIORIDADES.map((p) => (
            <option key={p.codigo} value={p.codigo}>
              {p.texto}
            </option>
          ))}
        </select>
        <select
          className="control"
          aria-label="Ordenar"
          value={orden}
          onChange={(e) => {
            reiniciarPagina();
            setOrden(e.target.value as FiltroSolicitudes['orden'] | '');
          }}
        >
          <option value="">Ordenar: Recientes</option>
          <option value="vencimiento">Ordenar: Plazo</option>
          <option value="prioridad">Ordenar: Prioridad</option>
          <option value="antiguas">Ordenar: Antiguas</option>
        </select>
      </div>

      {error && <Aviso tono="error" titulo="Error al cargar">{error}</Aviso>}

      <div className="tabla-contenedor">
        <table className="tabla">
          <thead>
            <tr>
              <th scope="col">Código</th>
              <th scope="col">Título</th>
              {columnas.has('cliente') && <th scope="col">Cliente · Sede</th>}
              {columnas.has('sede') && <th scope="col">Sede</th>}
              {role === 'CLIENTE' ? (
                <>
                  <th scope="col">Estado</th>
                  <th scope="col">Prioridad</th>
                </>
              ) : (
                <>
                  <th scope="col">Prioridad</th>
                  <th scope="col">Estado</th>
                </>
              )}
              {columnas.has('tecnico') && <th scope="col">Técnico</th>}
              {columnas.has('plazo') && <th scope="col">Plazo</th>}
              {columnas.has('creada') && <th scope="col">Creada</th>}
              {columnas.has('accion') && (
                <th scope="col" className="tabla__acciones">
                  <span className="solo-lectores">Acciones</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <FilasSkeleton filas={7} columnas={totalColumnas} texto="Cargando solicitudes…" />
            ) : !pagina?.data.length ? (
              <tr>
                <td colSpan={totalColumnas} className="tabla__vacia">
                  <div className="pila pila--sm centrado">
                    <span>No hay solicitudes en esta vista.</span>
                    {role === 'CLIENTE' && (
                      <Link className="enlace" to="/requests/new">
                        Crear una solicitud
                      </Link>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              pagina.data.map((s) => (
                <tr key={s.id} className="tabla__fila--interactiva" onClick={() => navigate(`/requests/${s.id}`)}>
                  <td className="tabla__codigo">{s.codigo}</td>
                  <td className="tabla__principal">
                    <Link to={`/requests/${s.id}`} className="tabla__enlace" onClick={(e) => e.stopPropagation()}>
                      {s.titulo}
                    </Link>
                  </td>
                  {columnas.has('cliente') && (
                    <td>
                      {s.cliente_nombre} · {s.sede_nombre}
                    </td>
                  )}
                  {columnas.has('sede') && <td>{s.sede_nombre}</td>}
                  {role === 'CLIENTE' ? (
                    <>
                      <td>
                        <EstadoBadge estado={s.estado} rol={role} />
                      </td>
                      <td>
                        <Prioridad codigo={s.prioridad} />
                      </td>
                    </>
                  ) : (
                    <>
                      <td>
                        <Prioridad codigo={s.prioridad} />
                      </td>
                      <td>
                        <EstadoBadge estado={s.estado} rol={role} />
                      </td>
                    </>
                  )}
                  {columnas.has('tecnico') && <td className={s.tecnico_nombre ? undefined : 'texto-tenue'}>{s.tecnico_nombre ?? 'Sin asignar'}</td>}
                  {columnas.has('plazo') && (
                    <td>
                      <PlazoBadge solicitud={s} />
                    </td>
                  )}
                  {columnas.has('creada') && <td className="texto-tenue">{formatoFecha(s.created_at)}</td>}
                  {columnas.has('accion') && (
                    <td className="tabla__acciones">
                      <Link to={`/requests/${s.id}`} className="enlace" onClick={(e) => e.stopPropagation()} aria-label={`${textoAccion(s)} ${s.codigo}`}>
                        {textoAccion(s)}
                      </Link>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagina && pagina.meta.total > 0 && (
        <Paginacion
          pagina={paginaActual}
          totalPaginas={Math.max(pagina.meta.totalPages, 1)}
          mostrando={pagina.data.length}
          total={pagina.meta.total}
          alCambiar={cambiarPagina}
        />
      )}
    </>
  );
}
