import React from 'react';
import { Link } from 'react-router-dom';
import '../auth.css';
import { OdinMark } from '../../../shared/components/atoms/OdinMark.js';

/**
 * Plantilla de las pantallas de acceso (login, recuperar, restablecer).
 * Acceso exclusivo para el equipo interno (Administrador, Coordinador,
 * Técnico): el cliente tiene su propia página de inicio con su acceso
 * embebido, separada de esta pantalla.
 */
const ROLES_INTERNOS = ['Administrador', 'Coordinador', 'Técnico'];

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
        <h2>El panel operativo de ODÍN.</h2>
        <p className="texto-tenue">Acceso exclusivo para el equipo: administradores, coordinadores y técnicos de campo.</p>
      </div>

      <ul className="acceso__roles" aria-label="Roles con acceso al panel">
        {ROLES_INTERNOS.map((rol) => (
          <li key={rol} className="acceso__rol">
            {rol}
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
