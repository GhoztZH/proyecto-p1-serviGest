import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Badge } from '../../../shared/components/atoms/Badge.js';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { Paginacion } from '../../../shared/components/molecules/Paginacion.js';
import { SkeletonTabla } from '../../../shared/components/atoms/Skeleton.js';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import type { Pagina } from '../../../shared/types/api.js';
import { auditoriaService, type FiltroAuditoria, type RegistroAuditoria } from '../services/auditoria.service.js';
import '../audit.css';

/** Entidades que registra el backend. Vacío = todas. */
export const ENTIDADES = ['', 'sesion', 'usuarios', 'clientes', 'sedes', 'tecnicos', 'auditoria'];
export const ACCIONES = ['', 'LOGIN', 'LOGOUT', 'LOGIN_FALLIDO', 'CREAR', 'ACTUALIZAR', 'ELIMINAR', 'CAMBIAR_PASSWORD', 'EXPORTAR'];

const fechaHora = (iso: string) => new Date(iso).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' });

export const tonoAccion = (accion: string) =>
  accion.includes('FALLIDO') ? 'danger' : accion === 'LOGIN' || accion === 'LOGOUT' ? 'neutral' : 'role';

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

/** Registro inalterable de auditoría del sistema (solo Administrador), con exportación a Excel. */
export const AuditoriaPage: React.FC = () => {
  const [pagina, setPagina] = useState(1);
  const [entidad, setEntidad] = useState('');
  const [accion, setAccion] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [datos, setDatos] = useState<Pagina<RegistroAuditoria> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exportando, setExportando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const filtro: Omit<FiltroAuditoria, 'page' | 'limit'> = { entidad, accion, desde, hasta };
  const rangoInvalido = desde !== '' && hasta !== '' && desde > hasta;

  useEffect(() => {
    if (rangoInvalido) return;
    let cancelado = false;
    setError(null);
    auditoriaService
      .listar({ page: pagina, limit: 15, entidad, accion, desde, hasta })
      .then((d) => { if (!cancelado) setDatos(d); })
      .catch((err) => { if (!cancelado) setError(mensajeDeError(err, 'No se pudo cargar la auditoría')); });
    return () => { cancelado = true; };
  }, [pagina, entidad, accion, desde, hasta, rangoInvalido]);

  const cambiar = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    set(e.target.value);
    setPagina(1);
  };

  const exportar = async () => {
    setExportando(true);
    setError(null);
    setAviso(null);
    try {
      const r = await auditoriaService.exportar(filtro);
      setAviso(r.truncada ? `Se exportaron las ${r.filas} filas más recientes (el resultado superaba el límite de exportación). Acota las fechas para el resto.` : `Se exportaron ${r.filas} registros.`);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo exportar la auditoría'));
    } finally {
      setExportando(false);
    }
  };

  const acciones = (
    <Button variant="secondary" onClick={exportar} disabled={exportando || rangoInvalido || datos?.meta.total === 0}>
      <Download aria-hidden="true" size={16} /> {exportando ? 'Exportando…' : 'Exportar a Excel'}
    </Button>
  );

  return (
    <>
      <EncabezadoPagina titulo="Auditoría" subtitulo="Registro inalterable de accesos y cambios del sistema" acciones={acciones} />
      <div className="pila">
        <div className="fila">
          <select className="control" aria-label="Filtrar por entidad" value={entidad} onChange={cambiar(setEntidad)}>
            {ENTIDADES.map((e) => <option key={e} value={e}>{e === '' ? 'Todas las entidades' : e}</option>)}
          </select>
          <select className="control" aria-label="Filtrar por acción" value={accion} onChange={cambiar(setAccion)}>
            {ACCIONES.map((a) => <option key={a} value={a}>{a === '' ? 'Todas las acciones' : a}</option>)}
          </select>
          <label className="fila"><span className="nota">Desde</span><input className="control" type="date" value={desde} max={hasta || undefined} onChange={cambiar(setDesde)} /></label>
          <label className="fila"><span className="nota">Hasta</span><input className="control" type="date" value={hasta} min={desde || undefined} onChange={cambiar(setHasta)} /></label>
        </div>

        {rangoInvalido && <Aviso tono="error">La fecha inicial no puede ser posterior a la final.</Aviso>}
        {error && <Aviso tono="error">{error}</Aviso>}
        {aviso && <Aviso tono="correcto">{aviso}</Aviso>}
        {!error && !datos && !rangoInvalido && <SkeletonTabla filas={8} columnas={6} texto="Cargando registros…" />}

        {datos && (
          <Tarjeta className="aparece">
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
      </div>
    </>
  );
};
