import React from 'react';
import { Link } from 'react-router-dom';
import '../auth.css';
import { OdinMark } from '../../../shared/components/atoms/OdinMark.js';

/**
 * Plantilla de las pantallas de acceso (login, recuperar, restablecer).
 * No pertenecen a ningún rol: a la izquierda se presenta el sistema con los
 * cuatro colores de rol; a la derecha va el formulario.
 */
const ROLES = [
  { nombre: 'Administrador', detalle: 'Usuarios, catálogos y auditoría', color: 'var(--color-role-admin)' },
  { nombre: 'Coordinador', detalle: 'Aprueba, prioriza y asigna', color: 'var(--color-role-coordinador)' },
  { nombre: 'Técnico', detalle: 'Atiende y resuelve', color: 'var(--color-role-tecnico)' },
  { nombre: 'Cliente', detalle: 'Solicita y da seguimiento', color: 'var(--color-role-cliente)' },
];

export interface AccesoLayoutProps {
  icono?: React.ReactNode;
  titulo: string;
  subtitulo?: React.ReactNode;
  children: React.ReactNode;
}

export const AccesoLayout: React.FC<AccesoLayoutProps> = ({ icono, titulo, subtitulo, children }) => (
  <div className="acceso">
    <aside className="acceso__presentacion">
      <Link to="/login" className="marca">
        <OdinMark className="marca__logo" />
        <span>ODÍN</span>
      </Link>

      <div className="acceso__lema">
        <span className="sobretitulo">Gestión de solicitudes de servicio técnico</span>
        <h2>Reporta la falla. Nosotros nos encargamos del resto.</h2>
        <p className="texto-tenue">
          Registra tu solicitud en minutos, te asignamos al técnico indicado según su especialidad y sigues cada avance con plazos de
          atención claros.
        </p>
      </div>

      <ul className="acceso__roles" aria-label="Roles del sistema">
        {ROLES.map((r) => (
          <li key={r.nombre} className="acceso__rol">
            <span className="acceso__rol-color" style={{ backgroundColor: r.color }} aria-hidden="true" />
            <span className="acceso__rol-textos">
              <span className="titulo-tarjeta">{r.nombre}</span>
              <span className="nota">{r.detalle}</span>
            </span>
          </li>
        ))}
      </ul>

      <p className="acceso__pie">Universidad de Guayaquil · DAWA 2026</p>
    </aside>

    <main className="acceso__formulario">
      <div className="acceso__tarjeta">
        <div className="pila pila--md">
          {icono && <span className="acceso__icono">{icono}</span>}
          <div className="encabezado__textos">
            <h1 className="titulo-pagina">{titulo}</h1>
            {subtitulo && <p className="encabezado__subtitulo">{subtitulo}</p>}
          </div>
        </div>
        {children}
      </div>
    </main>
  </div>
);
