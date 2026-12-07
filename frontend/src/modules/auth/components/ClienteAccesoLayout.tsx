import React from 'react';
import { Link } from 'react-router-dom';
import '../auth.css';
import { OdinMark } from '../../../shared/components/atoms/OdinMark.js';

/**
 * Plantilla de las pantallas de acceso para clientes (login).
 * Separada de `AccesoLayout`: esa es exclusiva del equipo interno
 * (Administrador, Coordinador, Técnico) y por eso lleva el panel oscuro
 * de presentación/marca ("la puerta del equipo interno"). El cliente no
 * debe ver ese panel — aquí es una sola columna centrada, solo el logo
 * y la tarjeta de acceso.
 */
export interface ClienteAccesoLayoutProps {
  icono?: React.ReactNode;
  titulo: string;
  subtitulo?: React.ReactNode;
  children: React.ReactNode;
}

export const ClienteAccesoLayout: React.FC<ClienteAccesoLayoutProps> = ({ icono, titulo, subtitulo, children }) => (
  <div className="acceso-cliente">
    <Link to="/login/clientes" className="acceso-cliente__marca">
      <OdinMark className="marca__logo" />
      <span>ODÍN</span>
    </Link>

    <div className="acceso-cliente__tarjeta">
      <div className="pila pila--md">
        {icono && <span className="acceso__icono">{icono}</span>}
        <div className="encabezado__textos">
          <h1 className="titulo-pagina">{titulo}</h1>
          {subtitulo && <p className="encabezado__subtitulo">{subtitulo}</p>}
        </div>
      </div>
      {children}
    </div>

    <p className="acceso-cliente__pie">
      ¿Eres parte del equipo? <Link to="/login" className="enlace">Inicia sesión aquí</Link>
    </p>
  </div>
);
