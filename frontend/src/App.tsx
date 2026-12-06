import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './shared/context/AuthContext.js';
import { AppLayout } from './shared/components/layout/AppLayout.js';
import { RutaProtegida } from './shared/components/layout/RutaProtegida.js';
import { ModuloPendiente } from './shared/components/organisms/ModuloPendiente.js';

// Integrante 1: acceso, perfil y usuarios
import { LoginPage } from './modules/auth/pages/LoginPage.js';
import { RecuperarPage } from './modules/auth/pages/RecuperarPage.js';
import { RestablecerPage } from './modules/auth/pages/RestablecerPage.js';
import { PerfilPage } from './modules/auth/pages/PerfilPage.js';
import { UsuariosPage } from './modules/users/pages/UsuariosPage.js';
// Integrante 3: solicitudes
import { NuevaSolicitudPage } from './modules/requests/pages/NuevaSolicitudPage.js';
import { SolicitudDetallePage } from './modules/requests/pages/SolicitudDetallePage.js';
import { SolicitudesPage } from './modules/requests/pages/SolicitudesPage.js';
// Rol técnico: disponibilidad
import { DisponibilidadPage } from './modules/technicians/pages/DisponibilidadPage.js';
import { MiPanelPage } from './modules/technicians/pages/MiPanelPage.js';
// Integrante 2: técnicos, clientes y sedes, catálogos y parámetros
import { TecnicosPage } from './modules/technicians/pages/TecnicosPage.js';
import { ClientesPage } from './modules/clients/pages/ClientesPage.js';
import { NuevoClientePage } from './modules/clients/pages/NuevoClientePage.js';
import { CatalogosPage } from './modules/catalogs/pages/CatalogosPage.js';
import { ParametrosPage } from './modules/catalogs/pages/ParametrosPage.js';
// Integrante 4: reportes del administrador (A1)
import { ReportesPage } from './modules/dashboard/pages/ReportesPage.js';
import { AuditoriaPage } from './modules/audit/pages/AuditoriaPage.js';
import { NotificacionesPage } from './modules/notifications/pages/NotificacionesPage.js';
// Ayuda del cliente y configuración personal
import { AyudaPage } from './modules/clients/pages/AyudaPage.js';
import { ConfiguracionPage } from './modules/settings/pages/ConfiguracionPage.js';

/** Redirección al inicio correspondiente por rol */
const RedireccionInicio: React.FC = () => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.rol === 'ADMIN') return <Navigate to="/users" replace />;
  if (user.rol === 'TECNICO') return <Navigate to="/dashboard" replace />;
  return <Navigate to="/requests" replace />;
};

/** /dashboard: el técnico ve T1 · Mi panel; A1 y CO1 siguen pendientes (Integrante 4). */
const PanelInicio: React.FC = () => {
  const { user } = useAuth();
  if (user?.rol === 'TECNICO') return <MiPanelPage />;
  if (user?.rol === 'ADMIN') return <ReportesPage />;
  return (
    <ModuloPendiente
      titulo="Dashboard"
      descripcion="Reportes globales y dashboard operativo."
      pantallas="A1 · CO1"
      integrante={4}
    />
  );
};

/**
 * Pantallas pendientes de otros integrantes. Al integrar un módulo, reemplaza su
 * `element` por la página real y conserva la ruta (el menú lateral ya apunta a ella).
 */
const PENDIENTES: { ruta: string; titulo: string; descripcion: string; pantallas?: string; integrante?: number }[] = [
  { ruta: '/workload', titulo: 'Carga del equipo', descripcion: 'Carga activa por técnico (0 a 5 solicitudes activas).', pantallas: 'CO4', integrante: 4 },
];

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Rutas públicas */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/recuperar" element={<RecuperarPage />} />
          <Route path="/restablecer" element={<RestablecerPage />} />

          {/* Rutas protegidas dentro de la plantilla */}
          <Route
            element={
              <RutaProtegida>
                <AppLayout />
              </RutaProtegida>
            }
          >
            <Route path="/" element={<RedireccionInicio />} />
            <Route path="/profile" element={<PerfilPage />} />
            <Route path="/perfil" element={<Navigate to="/profile" replace />} />

            <Route
              path="/users"
              element={
                <RutaProtegida rolesPermitidos={['ADMIN']}>
                  <UsuariosPage />
                </RutaProtegida>
              }
            />
            <Route path="/usuarios" element={<Navigate to="/users" replace />} />

            <Route path="/settings" element={<ConfiguracionPage />} />
            <Route path="/configuracion" element={<Navigate to="/settings" replace />} />
            <Route
              path="/help"
              element={
                <RutaProtegida rolesPermitidos={['CLIENTE']}>
                  <AyudaPage />
                </RutaProtegida>
              }
            />
            <Route path="/ayuda" element={<Navigate to="/help" replace />} />

            <Route path="/requests" element={<SolicitudesPage />} />
            <Route path="/requests/new" element={<NuevaSolicitudPage />} />
            <Route path="/requests/nueva" element={<Navigate to="/requests/new" replace />} />
            <Route path="/requests/:id" element={<SolicitudDetallePage />} />
            <Route path="/solicitudes" element={<Navigate to="/requests" replace />} />
            <Route path="/solicitudes/nueva" element={<Navigate to="/requests/new" replace />} />
            <Route path="/solicitudes/:id" element={<SolicitudDetallePage />} />

            <Route path="/dashboard" element={<PanelInicio />} />
            <Route
              path="/availability"
              element={
                <RutaProtegida rolesPermitidos={['TECNICO']}>
                  <DisponibilidadPage />
                </RutaProtegida>
              }
            />

            <Route
              path="/technicians"
              element={
                <RutaProtegida rolesPermitidos={['ADMIN', 'COORDINADOR']}>
                  <TecnicosPage />
                </RutaProtegida>
              }
            />
            <Route
              path="/clients"
              element={
                <RutaProtegida rolesPermitidos={['ADMIN', 'COORDINADOR']}>
                  <ClientesPage />
                </RutaProtegida>
              }
            />
            <Route
              path="/clients/new"
              element={
                <RutaProtegida rolesPermitidos={['ADMIN']}>
                  <NuevoClientePage />
                </RutaProtegida>
              }
            />
            <Route
              path="/catalogs"
              element={
                <RutaProtegida rolesPermitidos={['ADMIN']}>
                  <CatalogosPage />
                </RutaProtegida>
              }
            />
            <Route
              path="/parameters"
              element={
                <RutaProtegida rolesPermitidos={['ADMIN']}>
                  <ParametrosPage />
                </RutaProtegida>
              }
            />

            <Route
              path="/audit"
              element={
                <RutaProtegida rolesPermitidos={['ADMIN']}>
                  <AuditoriaPage />
                </RutaProtegida>
              }
            />
            <Route path="/notifications" element={<NotificacionesPage />} />

            {PENDIENTES.map(({ ruta, ...p }) => (
              <Route key={ruta} path={ruta} element={<ModuloPendiente {...p} />} />
            ))}
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
