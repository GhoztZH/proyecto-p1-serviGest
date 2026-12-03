import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { Paperclip, Upload, X } from 'lucide-react';
import type { Adjunto } from '../types/solicitud.types';
import { solicitudService } from '../services/solicitud.service';
import { Aviso } from '../../../shared/components/molecules/Aviso';
import { mensajeDeError } from '../../../shared/utils/errores';

export const TIPOS_PERMITIDOS = ['image/jpeg', 'image/png', 'application/pdf', 'text/plain'];
export const TAMANO_MAXIMO = 5 * 1024 * 1024;
export const MAXIMO_ARCHIVOS = 5;

export function formatTamano(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function motivoRechazo(archivo: File): string | null {
  if (!TIPOS_PERMITIDOS.includes(archivo.type)) return `"${archivo.name}": solo se admiten JPG, PNG, PDF o TXT`;
  if (archivo.size > TAMANO_MAXIMO) return `"${archivo.name}" supera los 5 MB`;
  return null;
}

/** Zona para arrastrar o elegir archivos. La versión compacta (una línea) se usa en el detalle. */
export function ZonaArchivos({
  alElegir,
  deshabilitada = false,
  compacta = false,
}: {
  alElegir: (archivos: File[]) => void;
  deshabilitada?: boolean;
  compacta?: boolean;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [sobre, setSobre] = useState(false);

  const soltar = (e: DragEvent) => {
    e.preventDefault();
    setSobre(false);
    if (!deshabilitada) alElegir([...e.dataTransfer.files]);
  };

  const abrir = () => {
    if (!deshabilitada) entrada.current?.click();
  };

  const teclado = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      abrir();
    }
  };

  const clases = ['zona-archivos', compacta && 'zona-archivos--compacta', sobre && 'zona-archivos--sobre', deshabilitada && 'zona-archivos--deshabilitada'].filter(Boolean).join(' ');

  return (
    <>
      <div
        className={clases}
        role="button"
        tabIndex={deshabilitada ? -1 : 0}
        aria-disabled={deshabilitada}
        onClick={abrir}
        onKeyDown={teclado}
        onDragOver={(e) => {
          e.preventDefault();
          setSobre(true);
        }}
        onDragLeave={() => setSobre(false)}
        onDrop={soltar}
      >
        <Upload aria-hidden="true" className="texto-tenue" />
        <span className="zona-archivos__titulo">{compacta ? 'Adjuntar archivos' : 'Arrastra archivos aquí o haz clic para elegirlos'}</span>
        <span className="nota">JPG, PNG, PDF o TXT · máximo 5 MB cada uno · hasta {MAXIMO_ARCHIVOS} archivos</span>
      </div>
      <input
        ref={entrada}
        type="file"
        multiple
        hidden
        accept=".jpg,.jpeg,.png,.pdf,.txt"
        onChange={(e) => {
          alElegir([...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
    </>
  );
}

/** Fichas de archivos elegidos (antes de enviar), con opción de quitarlos. */
export function ArchivosElegidos({ archivos, alQuitar }: { archivos: File[]; alQuitar: (indice: number) => void }) {
  if (!archivos.length) return null;
  return (
    <div className="fila">
      {archivos.map((a, i) => (
        <span key={`${a.name}-${i}`} className="ficha">
          <Paperclip aria-hidden="true" />
          <span className="ficha__nombre">{a.name}</span>
          <span className="nota">{formatTamano(a.size)}</span>
          <button type="button" className="ficha__quitar" onClick={() => alQuitar(i)} aria-label={`Quitar ${a.name}`}>
            <X aria-hidden="true" />
          </button>
        </span>
      ))}
    </div>
  );
}

/** Adjuntos de una solicitud existente: descarga y, si se permite, subida de nuevos. */
export function Adjuntos({
  solicitudId,
  adjuntos,
  puedeAdjuntar,
  alCambiar,
}: {
  solicitudId: number;
  adjuntos: Adjunto[];
  puedeAdjuntar: boolean;
  alCambiar: () => void;
}) {
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subir = async (archivos: File[]) => {
    const rechazo = archivos.map(motivoRechazo).find(Boolean);
    if (rechazo) {
      setError(rechazo);
      return;
    }
    if (!archivos.length) return;
    setSubiendo(true);
    setError(null);
    try {
      await solicitudService.subirAdjuntos(solicitudId, archivos);
      alCambiar();
    } catch (e) {
      setError(mensajeDeError(e, 'No se pudieron subir los archivos'));
    } finally {
      setSubiendo(false);
    }
  };

  if (!adjuntos.length && !puedeAdjuntar) return null;

  return (
    <div className="pila pila--sm">
      {error && <Aviso tono="error">{error}</Aviso>}
      {adjuntos.length > 0 && (
        <div className="fila">
          {adjuntos.map((a) => (
            <button
              key={a.id}
              type="button"
              className="ficha"
              title={`${formatTamano(a.tamano_bytes)} · subido por ${a.subido_por_nombre}. Clic para descargar`}
              onClick={() => solicitudService.descargarAdjunto(solicitudId, a).catch(() => setError('No se pudo descargar el archivo'))}
            >
              <Paperclip aria-hidden="true" />
              <span className="ficha__nombre">{a.nombre_original}</span>
            </button>
          ))}
        </div>
      )}
      {puedeAdjuntar && <ZonaArchivos compacta alElegir={(archivos) => void subir(archivos)} deshabilitada={subiendo} />}
    </div>
  );
}
