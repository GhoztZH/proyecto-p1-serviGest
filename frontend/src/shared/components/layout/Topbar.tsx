import React from 'react';
import { Link } from 'react-router-dom';
import { Bell, Moon, Search, Sun } from 'lucide-react';
import type { Miga } from '../../context/MigasContext.js';
import { useTema } from '../../hooks/useTema.js';
import { Avatar } from '../atoms/Avatar.js';

/**
 * Barra superior (DS · Organismos · Barra superior, vigente).
 * Franja del color del rol, miga de pan, búsqueda, tema, campana y avatar.
 *
 * Marcadores ligeros (sin datos en la API todavía):
 * - Búsqueda global: no existe endpoint; el campo se muestra deshabilitado.
 * - Campana: lleva a /notifications (módulo notifications, Integrante 4); sin contador
 *   hasta que ese módulo exponga los pendientes.
 */
export interface TopbarProps {
  migas: Miga[];
}

export const Topbar: React.FC<TopbarProps> = ({ migas }) => {
  const { tema, alternar } = useTema();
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
          <div className="buscador-global" aria-disabled="true" title="Búsqueda global: aún no hay un endpoint en la API">
            <Search aria-hidden="true" />
            <span>Buscar…</span>
          </div>
          <button type="button" className="boton-icono" onClick={alternar} aria-label={textoTema} title={textoTema}>
            {tema === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
          </button>
          <Link to="/notifications" className="boton-icono" aria-label="Notificaciones" title="Notificaciones">
            <Bell aria-hidden="true" />
          </Link>
          <Link to="/profile" aria-label="Mi perfil" title="Mi perfil">
            <Avatar size="m" />
          </Link>
        </div>
      </div>
    </header>
  );
};
