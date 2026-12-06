import React, { useMemo, useState } from 'react';
import { Bell, ChevronDown, ChevronUp, ClipboardList, FilePlus2, Mail, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EncabezadoPagina } from '../../../shared/components/organisms/EncabezadoPagina.js';
import { Tarjeta } from '../../../shared/components/organisms/Tarjeta.js';
import '../clients.css';

interface PreguntaFrecuente {
  id: string;
  pregunta: string;
  respuesta: string;
  palabrasClave: string;
}

const PREGUNTAS: PreguntaFrecuente[] = [
  {
    id: 'plazos',
    pregunta: '¿Cuánto tarda la atención de mi solicitud?',
    respuesta:
      'Depende de la prioridad asignada: Crítica 4 horas, Alta 8 horas, Media 24 horas y Baja 72 horas. El seguimiento muestra en todo momento si la atención va a tiempo, por vencer o vencida.',
    palabrasClave: 'plazos tiempo horas prioridad critica alta media baja sla',
  },
  {
    id: 'estados',
    pregunta: '¿Qué significa cada estado de una solicitud?',
    respuesta:
      'Registrada: recibida y pendiente de revisión. Aprobada: validada por coordinación. Asignada: ya tiene técnico. En proceso: el técnico está trabajando en ella. Pendiente de información: el técnico necesita una aclaración tuya. Resuelta: solución aplicada. Cerrada o Cancelada: estados finales.',
    palabrasClave: 'estados registrada aprobada asignada proceso pendiente resuelta cerrada cancelada',
  },
  {
    id: 'responder',
    pregunta: '¿Cómo respondo cuando el técnico me pide información?',
    respuesta:
      'Cuando una solicitud pasa a "Pendiente de información", verás un aviso en Mis solicitudes. Entra al detalle de esa solicitud y envía tu respuesta en el bloque superior o agrega un comentario en el historial.',
    palabrasClave: 'responder informacion tecnico pendiente comentario',
  },
  {
    id: 'adjuntos',
    pregunta: '¿Qué archivos puedo adjuntar?',
    respuesta:
      'Puedes subir hasta 5 archivos por carga en formato JPG, PNG, PDF o TXT, con un tamaño máximo de 5 MB por archivo, tanto al crear la solicitud como durante su seguimiento.',
    palabrasClave: 'adjuntos archivos fotos pdf jpg png txt limite tamano',
  },
  {
    id: 'cancelar',
    pregunta: '¿Puedo cancelar una solicitud?',
    respuesta:
      'Sí. Puedes cancelar una solicitud desde su detalle mientras se encuentre en estado "Registrada" o "Aprobada", antes de que sea asignada a un técnico. Una solicitud cancelada no puede reabrirse.',
    palabrasClave: 'cancelar solicitud eliminar anular',
  },
  {
    id: 'password',
    pregunta: '¿Cómo cambio mi contraseña?',
    respuesta:
      'Ingresa a Mi perfil en el menú lateral, abre la sección Seguridad y pulsa "Cambiar contraseña". Si olvidaste tu clave antes de entrar, usa "¿Olvidaste tu contraseña?" en la pantalla de inicio de sesión.',
    palabrasClave: 'contrasena clave password perfil seguridad recuperar',
  },
];

const GUIAS_RAPIDAS = [
  {
    titulo: 'Crear una solicitud',
    detalle: 'Elige sede, categoría y describe la falla',
    ruta: '/requests/new',
    icono: FilePlus2,
  },
  {
    titulo: 'Dar seguimiento a una solicitud',
    detalle: 'Estados, plazos e historial completo',
    ruta: '/requests',
    icono: ClipboardList,
  },
  {
    titulo: 'Configurar mis avisos',
    detalle: 'Apariencia, sede predeterminada y correo',
    ruta: '/settings',
    icono: Bell,
  },
];

/** C6 · Ayuda (Cliente): preguntas frecuentes con búsqueda, guías rápidas y contacto con soporte. */
export const AyudaPage: React.FC = () => {
  const [busqueda, setBusqueda] = useState('');
  const [abiertaId, setAbiertaId] = useState<string | null>('plazos');

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return PREGUNTAS;
    return PREGUNTAS.filter(
      (p) =>
        p.pregunta.toLowerCase().includes(q) ||
        p.respuesta.toLowerCase().includes(q) ||
        p.palabrasClave.includes(q),
    );
  }, [busqueda]);

  return (
    <>
      <EncabezadoPagina
        titulo="Ayuda"
        subtitulo="Respuestas rápidas y formas de contactarnos"
      />

      <div className="ayuda-busqueda">
        <Search aria-hidden="true" />
        <label htmlFor="buscar-ayuda" className="solo-lectores">
          Buscar en preguntas frecuentes
        </label>
        <input
          id="buscar-ayuda"
          type="search"
          className="control"
          placeholder="Busca por tema: plazos, adjuntos, estados…"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      <div className="columnas">
        <Tarjeta titulo="Preguntas frecuentes">
          {filtradas.length === 0 ? (
            <p className="nota">
              No encontramos preguntas sobre “{busqueda.trim()}”. Prueba con otra palabra o escribe a soporte.
            </p>
          ) : (
            <div className="faq-lista">
              {filtradas.map((item) => {
                const abierta = abiertaId === item.id;
                return (
                  <div key={item.id} className="faq-item">
                    <button
                      type="button"
                      className="faq-item__boton"
                      aria-expanded={abierta}
                      onClick={() => setAbiertaId(abierta ? null : item.id)}
                    >
                      <span>{item.pregunta}</span>
                      {abierta ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
                    </button>
                    {abierta && <p className="faq-item__respuesta">{item.respuesta}</p>}
                  </div>
                );
              })}
            </div>
          )}
        </Tarjeta>

        <div className="pila">
          <Tarjeta titulo="Guías rápidas">
            <div className="pila pila--sm">
              {GUIAS_RAPIDAS.map((guia) => {
                const Icono = guia.icono;
                return (
                  <Link key={guia.ruta} to={guia.ruta} className="guia-item">
                    <span className="guia-item__icono" aria-hidden="true">
                      <Icono />
                    </span>
                    <div className="guia-item__textos">
                      <span className="etiqueta">{guia.titulo}</span>
                      <span className="nota">{guia.detalle}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </Tarjeta>

          <Tarjeta titulo="¿No encontraste lo que buscabas?">
            <div className="pila pila--sm">
              <div className="fila-dato">
                <span className="fila-dato__etiqueta">Correo</span>
                <span className="fila-dato__valor">soporte@servigest.ec</span>
              </div>
              <div className="fila-dato">
                <span className="fila-dato__etiqueta">Teléfono</span>
                <span className="fila-dato__valor">04 000 0000</span>
              </div>
              <div className="fila-dato">
                <span className="fila-dato__etiqueta">Horario</span>
                <span className="fila-dato__valor">Lun–Vie, 08:00–18:00</span>
              </div>
            </div>

            <a
              className="btn btn--primary btn--bloque"
              href="mailto:soporte@servigest.ec?subject=Soporte%20ServiGest%20Ecuador"
            >
              <Mail aria-hidden="true" />
              Escribir a soporte
            </a>

            <p className="nota">
              Si tu consulta es sobre una solicitud, responde desde su seguimiento para que el técnico lo vea.
            </p>
          </Tarjeta>
        </div>
      </div>
    </>
  );
};
