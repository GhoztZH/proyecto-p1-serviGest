import React from 'react';
import { Navigate, useLocation, Outlet } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import type { Rol } from '../../types/api.js';
import { NOMBRE_ROL } from '../../utils/roles.js';
import { rutaLoginGuardada } from '../../utils/rutasAcceso.js';
import { Tarjeta } from '../organisms/Tarjeta.js';
import { ButtonLink } from '../atoms/Button.js';

interface RutaProtegidaProps {
  rolesPermitidos?: Rol[];
  children?: React.ReactNode;
}

/**
 * Control de acceso a nivel de interfaz.
 * - Sin sesión: redirige a la pantalla de acceso del rol (cliente → /login/clientes) conservando la URL de origen.
 * - Con sesión pero rol no autorizado: muestra aviso de permisos insuficientes.
 */
export const RutaProtegida: React.FC<RutaProtegidaProps> = ({ rolesPermitidos, children }) => {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated || !user) {
    return <Navigate to={rutaLoginGuardada()} state={{ desde: location.pathname }} replace />;
  }

  if (rolesPermitidos && !rolesPermitidos.includes(user.rol)) {
    return (
      <Tarjeta>
        <div className="estado-vacio">
          <ShieldAlert aria-hidden="true" />
          <h1 className="titulo-seccion">Acceso denegado</h1>
          <p>Tu rol ({NOMBRE_ROL[user.rol]}) no tiene permisos para ver esta pantalla.</p>
          <ButtonLink to="/" variant="ghost">
            Volver al inicio
          </ButtonLink>
        </div>
      </Tarjeta>
    );
  }

  return children ? <>{children}</> : <Outlet />;
};
