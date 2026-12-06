import React from 'react';
import { Link } from 'react-router-dom';
import { Bell, Moon, Sun } from 'lucide-react';
import type { Miga } from '../../context/MigasContext.js';
import { useTema } from '../../hooks/useTema.js';
import { BuscadorGlobal } from '../../../modules/search/components/BuscadorGlobal.js';
import { useNoLeidas } from '../../../modules/notifications/hooks/useNoLeidas.js';
import { useAuth } from '../../context/AuthContext.js';
import { Avatar } from '../atoms/Avatar.js';

/**
 * Barra superior (DS · Organismos · Barra superior, vigente).
 * Franja del color del rol, miga de pan, búsqueda, tema, campana y avatar.
 *
 * - Búsqueda global: combobox con resultados por módulo según el rol (modules/search).
 * - Campana: lleva a /notifications y muestra el número de avisos sin leer.
 */
export interface TopbarProps {
  migas: Miga[];
}

export const Topbar: React.FC<TopbarProps> = ({ migas }) => {
  const { tema, alternar } = useTema();
  const { isAuthenticated } = useAuth();
  const noLeidas = useNoLeidas(isAuthenticated);
  const textoTema = tema === 'dark' ? 'Usar tema claro' : 'Usar tema oscuro';

  return (
    <header className="barra-superior">
      <div className="barra-superior__franja" aria-hidden="true" />
      <div className="barra-superior__fila">
        <nav className="migas" aria-label="Ruta">
          <Link to="/">Inicio</Link>
          {migas.map((m, i) => {
            const ultima = i === migas.length - 1;
            return (
              <React.Fragment key={`${m.texto}-${i}`}>
                <span aria-hidden="true">/</span>
                {m.ruta && !ultima ? (
                  <Link to={m.ruta}>{m.texto}</Link>
                ) : (
                  <span className="migas__actual" aria-current={ultima ? 'page' : undefined}>
                    {m.texto}
                  </span>
                )}
              </React.Fragment>
            );
          })}
        </nav>

        <div className="barra-superior__acciones">
          <BuscadorGlobal />
          <button type="button" className="boton-icono" onClick={alternar} aria-label={textoTema} title={textoTema}>
            {tema === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
          </button>
          <Link to="/notifications" className="boton-icono" aria-label={noLeidas > 0 ? `Notificaciones: ${noLeidas} sin leer` : "Notificaciones"} title="Notificaciones">
            <Bell aria-hidden="true" />
            {noLeidas > 0 && <span className="boton-icono__contador" aria-hidden="true">{noLeidas > 99 ? "99+" : noLeidas}</span>}
          </Link>
          <Link to="/profile" aria-label="Mi perfil" title="Mi perfil">
            <Avatar size="m" />
          </Link>
        </div>
      </div>
    </header>
  );
};
