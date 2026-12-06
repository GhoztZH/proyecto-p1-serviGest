import React from 'react';
import { Link } from 'react-router-dom';
import '../auth.css';
import { OdinMark } from '../../../shared/components/atoms/OdinMark.js';

/**
 * Plantilla de las pantallas de acceso para clientes (login).
 * Separada de `AccesoLayout`, que es exclusiva del equipo interno
 * (Administrador, Coordinador, Técnico): el cliente tiene su propia
 * tarjeta de acceso, sin la lista de roles internos.
 */
export interface ClienteAccesoLayoutProps {
  icono?: React.ReactNode;
  titulo: string;
  subtitulo?: React.ReactNode;
  children: React.ReactNode;
}

export const ClienteAccesoLayout: React.FC<ClienteAccesoLayoutProps> = ({ icono, titulo, subtitulo, children }) => (
  <div className="acceso">
    <aside className="acceso__presentacion">
      <Link to="/login/clientes" className="marca">
        <OdinMark className="marca__logo" />
        <span>ODÍN</span>
      </Link>

      <div className="acceso__lema">
        <h2>Gestión de solicitudes de servicio técnico.</h2>
        <p className="texto-tenue">Reporta la falla, sigue el avance y revisa el historial, con la cuenta de tu empresa.</p>
      </div>

      <p className="acceso__pie">
        ¿Eres parte del equipo? <Link to="/login" className="enlace">Inicia sesión aquí</Link>
      </p>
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
