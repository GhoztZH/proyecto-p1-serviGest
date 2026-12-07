import React from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.js';
import { MigasProvider, useMigasActuales, type Miga } from '../../context/MigasContext.js';
import { Sidebar } from './Sidebar.js';
import { BarraCarga } from './BarraCarga.js';
import { Topbar } from './Topbar.js';
import { itemActivo } from './menu.js';
import { rutaLoginPara } from '../../utils/rutasAcceso.js';

/**
 * Plantilla de pantalla (DS · Plantillas): barra lateral + barra superior + contenido.
 */
const Estructura: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const migasPagina = useMigasActuales();

  if (!user) return null;

  const item = itemActivo(user.rol, pathname);
  const migas: Miga[] = migasPagina ?? (item ? [{ texto: item.texto, ruta: item.ruta }] : []);

  const cerrarSesion = () => {
    logout();
    navigate(rutaLoginPara(user.rol), { replace: true });
  };

  return (
    <div className="app">
      <BarraCarga />
      <Sidebar rol={user.rol} rutaActual={pathname} nombreUsuario={user.nombre} alCerrarSesion={cerrarSesion} />
      <div className="principal">
        <Topbar migas={migas} />
        <main className="contenido">
          {/* Al cambiar de pestaña el contenido entra con un fundido corto: la página no "salta" al reemplazarse. */}
          <div key={pathname} className="entrada-pagina">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export const AppLayout: React.FC = () => (
  <MigasProvider>
    <Estructura />
  </MigasProvider>
);
