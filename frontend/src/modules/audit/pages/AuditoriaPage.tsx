import React, { useEffect, useState } from 'react';
import { Badge } from '../../../shared/components/atoms/Badge.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { Paginacion } from '../../../shared/components/molecules/Paginacion.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import type { Pagina } from '../../../shared/types/api.js';
import '../audit.css';
import { auditoriaService, type RegistroAuditoria } from '../services/auditoria.service.js';

/** Entidades que registra el backend (sesiones, usuarios, catálogos…). Vacío = todas. */
const ENTIDADES = ['', 'sesion', 'usuarios', 'clientes', 'sedes', 'tecnicos', 'categorias', 'prioridades', 'especialidades', 'parametros'];

const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' });

const tonoAccion = (accion: string) => (accion.includes('FALLIDO') ? 'danger' : accion === 'LOGIN' || accion === 'LOGOUT' ? 'neutral' : 'role');

const Cambios: React.FC<{ r: RegistroAuditoria }> = ({ r }) => {
  if (!r.datos_antes && !r.datos_despues) return <span className="nota">—</span>;
  return (
    <details>
      <summary className="enlace">Ver cambios</summary>
      {r.datos_antes && <pre className="auditoria__json">Antes: {JSON.stringify(r.datos_antes, null, 2)}</pre>}
      {r.datos_despues && <pre className="auditoria__json">Después: {JSON.stringify(r.datos_despues, null, 2)}</pre>}
    </details>
  );
};

/** Registro inalterable de auditoría del sistema (solo Administrador). */
export const AuditoriaPage: React.FC = () => {
  const [pagina, setPagina] = useState(1);
  const [entidad, setEntidad] = useState('');
  const [datos, setDatos] = useState<Pagina<RegistroAuditoria> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    setError(null);
    auditoriaService
      .listar({ page: pagina, limit: 15, entidad })
      .then((d) => { if (!cancelado) setDatos(d); })
      .catch((err) => { if (!cancelado) setError(mensajeDeError(err, 'No se pudo cargar la auditoría')); });
    return () => { cancelado = true; };
  }, [pagina, entidad]);

  const filtro = (
    <select className="control" aria-label="Filtrar por entidad" value={entidad} onChange={(e) => { setEntidad(e.target.value); setPagina(1); }}>
      {ENTIDADES.map((e) => (
        <option key={e} value={e}>{e === '' ? 'Todas las entidades' : e}</option>
      ))}
    </select>
  );

  return (
    <>
      <EncabezadoPagina titulo="Auditoría" subtitulo="Registro inalterable de accesos y cambios del sistema" acciones={filtro} />
      {error && <Aviso tono="error">{error}</Aviso>}
      {!error && !datos && <p className="nota">Cargando registros…</p>}
      {datos && (
        <Tarjeta>
          <div className="tabla-contenedor">
            <table className="tabla">
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Usuario</th>
                  <th scope="col">Entidad</th>
                  <th scope="col">Acción</th>
                  <th scope="col">IP</th>
                  <th scope="col">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {datos.data.length === 0 ? (
                  <tr><td colSpan={6} className="tabla__vacia">No hay registros para este filtro.</td></tr>
                ) : (
                  datos.data.map((r) => (
                    <tr key={r.id}>
                      <td>{fechaHora(r.fecha)}</td>
                      <td>{r.usuario_nombre ?? (r.usuario_id ? `Usuario #${r.usuario_id}` : 'Sistema')}</td>
                      <td>{r.entidad}{r.entidad_id ? ` #${r.entidad_id}` : ''}</td>
                      <td><Badge tone={tonoAccion(r.accion)}>{r.accion}</Badge></td>
                      <td>{r.ip ?? '—'}</td>
                      <td><Cambios r={r} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Paginacion pagina={datos.meta.page} totalPaginas={datos.meta.totalPages} mostrando={datos.data.length} total={datos.meta.total} sufijo="registros" alCambiar={setPagina} />
        </Tarjeta>
      )}
    </>
  );
};
