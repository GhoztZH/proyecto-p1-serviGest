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
// Integrante 2: clientes, sedes, ayuda y configuración
import { ClientesPage } from './modules/clients/pages/ClientesPage.js';
import { AyudaPage } from './modules/clients/pages/AyudaPage.js';
import { ConfiguracionPage } from './modules/settings/pages/ConfiguracionPage.js';
// Integrante 3: solicitudes
import { NuevaSolicitudPage } from './modules/requests/pages/NuevaSolicitudPage.js';
import { SolicitudDetallePage } from './modules/requests/pages/SolicitudDetallePage.js';
import { SolicitudesPage } from './modules/requests/pages/SolicitudesPage.js';

/** Redirección al inicio correspondiente por rol */
const RedireccionInicio: React.FC = () => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.rol === 'ADMIN') return <Navigate to="/users" replace />;
  return <Navigate to="/requests" replace />;
};

/**
 * Pantallas pendientes de otros integrantes. Al integrar un módulo, reemplaza su
 * `element` por la página real y conserva la ruta (el menú lateral ya apunta a ella).
 */
const PENDIENTES: { ruta: string; titulo: string; descripcion: string; pantallas?: string; integrante?: number }[] = [
  { ruta: '/technicians', titulo: 'Técnicos', descripcion: 'Fichas del personal técnico, especialidades y disponibilidad.', pantallas: 'A5 · CO5', integrante: 2 },
  { ruta: '/catalogs', titulo: 'Catálogos', descripcion: 'Especialidades, categorías de averías y prioridades con su plazo.', pantallas: 'A9', integrante: 2 },
  { ruta: '/parameters', titulo: 'Parámetros', descripcion: 'Parámetros operativos del sistema.', pantallas: 'A9', integrante: 2 },
  { ruta: '/dashboard', titulo: 'Dashboard', descripcion: 'Reportes globales, dashboard operativo y panel del técnico.', pantallas: 'A1 · CO1 · T1', integrante: 4 },
  { ruta: '/workload', titulo: 'Carga del equipo', descripcion: 'Carga activa por técnico (0 a 5 solicitudes activas).', pantallas: 'CO4', integrante: 4 },
  { ruta: '/audit', titulo: 'Auditoría', descripcion: 'Registro inalterable de auditoría del sistema.', integrante: 4 },
  { ruta: '/notifications', titulo: 'Notificaciones', descripcion: 'Avisos del rol y panel rápido de la campana.', pantallas: 'A10 · CO7 · T4 · C4', integrante: 4 },
  { ruta: '/availability', titulo: 'Disponibilidad', descripcion: 'Disponibilidad del técnico para recibir solicitudes (aún sin diseño en Figma).' },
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

            <Route
              path="/clients"
              element={
                <RutaProtegida rolesPermitidos={['ADMIN', 'COORDINADOR']}>
                  <ClientesPage />
                </RutaProtegida>
              }
            />
            <Route path="/clientes" element={<Navigate to="/clients" replace />} />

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
