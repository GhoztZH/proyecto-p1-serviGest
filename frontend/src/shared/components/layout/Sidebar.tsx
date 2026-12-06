import React from 'react';
import { Link } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import type { Rol } from '../../types/api.js';
import { NOMBRE_ROL } from '../../utils/roles.js';
import { Avatar } from '../atoms/Avatar.js';
import { Badge } from '../atoms/Badge.js';
import { MENU_POR_ROL, itemActivo } from './menu.js';
import { OdinMark } from '../atoms/OdinMark.js';

/**
 * Barra lateral (DS · Organismos · Barra lateral, vigente).
 * Logo, rol actual, menú del rol agrupado y tarjeta del usuario con "Cerrar sesión".
 */
export interface SidebarProps {
  rol: Rol;
  rutaActual: string;
  nombreUsuario: string;
  alCerrarSesion: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ rol, rutaActual, nombreUsuario, alCerrarSesion }) => {
  const activo = itemActivo(rol, rutaActual);

  return (
    <aside className="barra-lateral">
      <Link to="/" className="marca" aria-label="ODÍN, ir al inicio">
        <OdinMark className="marca__logo" />
        <span>ODÍN</span>
      </Link>

      <div className="barra-lateral__rol">
        <Badge tone="role">{NOMBRE_ROL[rol]}</Badge>
      </div>

      <nav className="nav" aria-label="Menú principal">
        {MENU_POR_ROL[rol].map((grupo) => (
          <React.Fragment key={grupo.titulo}>
            <div className="nav__grupo sobretitulo">{grupo.titulo}</div>
            {grupo.items.map((item) => {
              const Icono = item.icono;
              const esActivo = item === activo;
              return (
                <Link
                  key={item.ruta}
                  to={item.ruta}
                  className={esActivo ? 'nav__item nav__item--activo' : 'nav__item'}
                  aria-current={esActivo ? 'page' : undefined}
                  title={item.texto}
                >
                  <Icono aria-hidden="true" />
                  <span>{item.texto}</span>
                </Link>
              );
            })}
          </React.Fragment>
        ))}
      </nav>

      <div className="barra-lateral__espaciador" />

      <div className="usuario-sesion">
        <Avatar size="m" />
        <div className="persona__textos">
          <span className="persona__nombre">{nombreUsuario}</span>
          <button type="button" className="usuario-sesion__salir" onClick={alCerrarSesion}>
            Cerrar sesión
          </button>
        </div>
        <button type="button" className="boton-icono usuario-sesion__salir-icono" onClick={alCerrarSesion} aria-label="Cerrar sesión" title="Cerrar sesión">
          <LogOut aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
};
