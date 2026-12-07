import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../shared/context/AuthContext.js';
import { Field } from '../../../shared/components/atoms/Field.js';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import { authService } from '../services/auth.service.js';
import { tomarAvisoSesion } from '../../../shared/utils/avisoSesion.js';
import { OdinMark } from '../../../shared/components/atoms/OdinMark.js';
import ilustracionMantenimiento from '../assets/ilustracion-mantenimiento.png';
import '../landing.css';

interface RolContenido {
  id: string;
  etiqueta: string;
  titulo: string;
  descripcion: string;
  bullets: string[];
  preview: { referencia: string; estado: string; titulo: string; pasos: [string, string, string]; avance: number };
}

const ROLES: RolContenido[] = [
  {
    id: 'cliente',
    etiqueta: 'Cliente',
    titulo: 'Reporta y da seguimiento sin llamadas',
    descripcion:
      'Tu empresa reporta la falla, sigue el avance y revisa el historial — todo desde un mismo lugar, sin depender de llamadas ni correos sueltos.',
    bullets: [
      'Reporta la falla en minutos, con evidencia adjunta',
      'Sigue el estado de tu solicitud en tiempo real',
      'Consulta el historial completo de cada sede',
    ],
    preview: { referencia: '#SOL-2048', estado: 'En progreso · técnico en sitio', titulo: 'Tu solicitud', pasos: ['Diagnóstico', 'Reparación en sitio', 'Cierre'], avance: 62 },
  },
  {
    id: 'coordinador',
    etiqueta: 'Coordinador',
    titulo: 'Prioriza y asigna con criterio',
    descripcion:
      'Visualiza la cola completa de solicitudes y asigna al técnico con la especialidad correcta, respetando carga y disponibilidad.',
    bullets: [
      'Visualiza la cola de solicitudes por prioridad',
      'Asigna al técnico con la especialidad correcta',
      'Controla el cumplimiento de los plazos de SLA',
    ],
    preview: { referencia: '#SOL-2051', estado: 'Por asignar · prioridad alta', titulo: 'Cola de solicitudes', pasos: ['Recibida', 'Asignación', 'En curso'], avance: 28 },
  },
  {
    id: 'tecnico',
    etiqueta: 'Técnico',
    titulo: 'Trabaja en campo sin perder el hilo',
    descripcion: 'Recibe tus visitas asignadas, registra evidencia desde el celular y cierra la solicitud con un clic.',
    bullets: [
      'Recibe tus visitas asignadas para el día',
      'Registra evidencia y comentarios desde el celular',
      'Cierra la solicitud al terminar, sin papeleo',
    ],
    preview: { referencia: '#SOL-2044', estado: 'Visita de hoy · mantenimiento A/C', titulo: 'Tu visita', pasos: ['En camino', 'En sitio', 'Cierre'], avance: 80 },
  },
  {
    id: 'administrador',
    etiqueta: 'Administrador',
    titulo: 'Visibilidad total de la operación',
    descripcion: 'Reportes y KPIs en tiempo real, auditoría de cada acción del equipo, y control de catálogos y parámetros.',
    bullets: [
      'Reportes y KPIs en tiempo real, por técnico y sede',
      'Audita cada acción relevante del equipo',
      'Gestiona catálogos, parámetros y usuarios',
    ],
    preview: { referencia: 'Reporte mensual', estado: '96% dentro del plazo de SLA', titulo: 'Operación general', pasos: ['Baja', 'Media/Alta', 'Crítica'], avance: 96 },
  },
];

/** Landing pública de clientes: presentación + acceso embebido (sin pasar por el login del equipo interno). */
export const LandingClientesPage: React.FC = () => {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const destino = (location.state as { desde?: string } | null)?.desde ?? '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso] = useState<string | null>(() => tomarAvisoSesion());
  const [rolActivo, setRolActivo] = useState(ROLES[0]!.id);

  if (isAuthenticated) return <Navigate to={destino} replace />;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const data = await authService.login(email, password);
      login(data.token, data.usuario);
      navigate(destino, { replace: true });
    } catch (err) {
      setError(mensajeDeError(err, 'Credenciales incorrectas o error en el servidor'));
      setCargando(false);
    }
  };

  const rol = ROLES.find((r) => r.id === rolActivo) ?? ROLES[0]!;

  return (
    <div className="landing">
      <header className="landing__nav">
        <Link to="/login/clientes" className="marca">
          <OdinMark className="marca__logo" />
          <span>ODÍN</span>
        </Link>
        <nav className="landing__nav-links" aria-label="Secciones">
          <a href="#producto">Producto</a>
          <a href="#como-funciona">Cómo funciona</a>
          <a href="#contacto">Contacto</a>
        </nav>
        <a href="#acceso" className="btn btn--secondary btn--sm">
          Iniciar sesión
        </a>
      </header>

      <main>
        <section className="landing__hero" id="producto">
          <div className="landing__hero-foto">
            <img src={ilustracionMantenimiento} alt="Coordinadora y técnico gestionando una solicitud de mantenimiento" />
            <div className="flash-card flash-card--ticket">
              <div className="flash-card__fila">
                <span className="flash-card__ref">#MI-195</span>
                <span className="chip chip--danger">Incidente mayor</span>
              </div>
              <p className="flash-card__titulo">Equipo de climatización requiere mantenimiento</p>
              <div className="flash-card__barra">
                <span style={{ width: '70%' }} />
              </div>
            </div>
            <div className="flash-card flash-card--sla">
              <div className="flash-card__fila">
                <span className="flash-card__ref">Abierto</span>
                <span className="chip chip--success">SLA activo</span>
              </div>
              <div className="flash-card__fila flash-card__fila--sm">
                <span>Primera respuesta</span>
                <strong className="texto-danger">-1h</strong>
              </div>
              <div className="flash-card__fila flash-card__fila--sm">
                <span>Resolución</span>
                <strong className="texto-success">5h</strong>
              </div>
            </div>
          </div>

          <div className="landing__hero-texto">
            <span className="chip chip--accent">Gestión de solicitudes de servicio técnico</span>
            <h1>Reporta la falla. Nosotros nos encargamos del resto.</h1>
            <p className="texto-tenue">
              Registra tu solicitud en minutos, te asignamos al técnico indicado según su especialidad y sigues cada avance
              con plazos de atención claros.
            </p>
            <p className="landing__prueba-social">
              <span className="landing__punto" aria-hidden="true" /> Más de 100 empresas en Ecuador ya reportan con ODÍN
            </p>
          </div>

          <div className="landing__hero-acceso" id="acceso">
            <div className="landing__acceso-tarjeta">
              <div className="pila pila--md">
                <div className="encabezado__textos">
                  <h2 className="titulo-pagina">Inicia sesión</h2>
                  <p className="encabezado__subtitulo">Accede con la cuenta de tu empresa</p>
                </div>
              </div>

              {aviso && !error && <Aviso tono="info" titulo="Tu sesión se cerró">{aviso}</Aviso>}
              {error && <Aviso tono="error" titulo="No pudimos iniciar tu sesión">{error}</Aviso>}

              <form className="pila" onSubmit={enviar}>
                <Field
                  label="Correo de acceso"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="nombre@odin.ec"
                />
                <div className="pila pila--sm">
                  <Field
                    label="Contraseña"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="Tu contraseña"
                  />
                  <Link to="/recuperar" className="enlace acceso__olvido">
                    ¿Olvidaste tu contraseña?
                  </Link>
                </div>
                <Button type="submit" size="lg" bloque disabled={cargando}>
                  {cargando ? 'Iniciando sesión…' : 'Iniciar sesión'}
                </Button>
              </form>

              <p className="nota acceso__ayuda">
                ¿Tu empresa aún no tiene acceso? <a href="#contacto">Solicítalo aquí</a>
              </p>
              <p className="nota acceso__ayuda">
                ¿Eres parte del equipo? <Link to="/login">Inicia sesión aquí</Link>
              </p>
            </div>
          </div>
        </section>

        <section className="landing__seccion landing__seccion--tenue" id="como-funciona">
          <div className="landing__encabezado">
            <h2>Cómo funciona</h2>
            <p className="texto-tenue">Tres pasos, de principio a fin</p>
          </div>
          <div className="landing__pasos">
            <div className="landing__paso">
              <span className="landing__paso-numero">1</span>
              <h3>Reporta la falla</h3>
              <p className="texto-tenue">Describe el problema, adjunta evidencia y elige la categoría. Tu solicitud queda registrada al instante.</p>
            </div>
            <div className="landing__paso">
              <span className="landing__paso-numero">2</span>
              <h3>Asignamos al técnico ideal</h3>
              <p className="texto-tenue">El coordinador prioriza según el plazo de atención y asigna al técnico con la especialidad correcta.</p>
            </div>
            <div className="landing__paso">
              <span className="landing__paso-numero">3</span>
              <h3>Sigues el avance</h3>
              <p className="texto-tenue">Recibes notificaciones en tiempo real: aprobación, asignación, visitas y cierre con evidencias.</p>
            </div>
          </div>
        </section>

        <section className="landing__seccion">
          <h2>Pensado para la operación real</h2>
          <div className="landing__beneficios">
            <div className="landing__beneficio">
              <h3>Plazos claros por prioridad</h3>
              <p className="texto-tenue">Baja, Media, Alta y Crítica, cada una con su tiempo de atención garantizado.</p>
            </div>
            <div className="landing__beneficio">
              <h3>Seguimiento en tiempo real</h3>
              <p className="texto-tenue">Notificaciones de cada cambio de estado, sin necesidad de llamar a preguntar.</p>
            </div>
            <div className="landing__beneficio">
              <h3>Historial y evidencias</h3>
              <p className="texto-tenue">Fotos, comentarios y avances quedan guardados en cada solicitud.</p>
            </div>
            <div className="landing__beneficio">
              <h3>Un técnico, la especialidad correcta</h3>
              <p className="texto-tenue">La asignación respeta carga y disponibilidad de cada técnico.</p>
            </div>
          </div>
        </section>

        <section className="landing__seccion">
          <div className="landing__encabezado">
            <h2>Un espacio diseñado para cada rol</h2>
            <p className="texto-tenue">Cada persona ve solo lo que necesita para hacer su trabajo</p>
          </div>

          <div className="landing__tabs" role="tablist" aria-label="Roles de ODÍN">
            {ROLES.map((r) => (
              <button
                key={r.id}
                type="button"
                role="tab"
                aria-selected={r.id === rolActivo}
                className={r.id === rolActivo ? 'landing__tab landing__tab--activo' : 'landing__tab'}
                onClick={() => setRolActivo(r.id)}
              >
                {r.etiqueta}
              </button>
            ))}
          </div>

          <div className="landing__panel-rol">
            <div className="landing__panel-rol-texto">
              <h3>{rol.titulo}</h3>
              <p className="texto-tenue">{rol.descripcion}</p>
              <ul className="landing__bullets">
                {rol.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
            <div className="landing__panel-rol-preview">
              <p className="flash-card__ref">
                {rol.preview.titulo} · {rol.preview.referencia}
              </p>
              <span className="chip chip--accent">{rol.preview.estado}</span>
              <div className="flash-card__barra flash-card__barra--lg">
                <span style={{ width: `${rol.preview.avance}%` }} />
              </div>
              <div className="landing__panel-rol-pasos">
                {rol.preview.pasos.map((p) => (
                  <span key={p}>{p}</span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="landing__cta" id="contacto">
          <div>
            <h2>¿Tu empresa todavía no tiene acceso a ODÍN?</h2>
            <p>Solicítalo y te contactamos en menos de 24 horas para activar tu cuenta.</p>
          </div>
          <a className="btn btn--sm landing__cta-boton" href="mailto:contacto@odin.ec">
            Solicitar acceso
          </a>
        </section>
      </main>

      <footer className="landing__footer">
        <span className="marca">
          <OdinMark className="marca__logo" />
          ODÍN © 2026
        </span>
        <nav aria-label="Legal">
          <a href="#">Privacidad</a>
          <a href="#">Términos</a>
          <a href="mailto:contacto@odin.ec">Contacto</a>
        </nav>
      </footer>
    </div>
  );
};
