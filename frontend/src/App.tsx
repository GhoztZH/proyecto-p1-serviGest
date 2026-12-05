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
  { ruta: '/clients', titulo: 'Clientes y sedes', descripcion: 'Empresas atendidas y sus sedes (CRUD del Administrador, consulta del Coordinador).', pantallas: 'A7 · A8 · CO6', integrante: 2 },
  { ruta: '/technicians', titulo: 'Técnicos', descripcion: 'Fichas del personal técnico, especialidades y disponibilidad.', pantallas: 'A5 · CO5', integrante: 2 },
  { ruta: '/catalogs', titulo: 'Catálogos', descripcion: 'Especialidades, categorías de averías y prioridades con su plazo.', pantallas: 'A9', integrante: 2 },
  { ruta: '/parameters', titulo: 'Parámetros', descripcion: 'Parámetros operativos del sistema.', pantallas: 'A9', integrante: 2 },
  { ruta: '/dashboard', titulo: 'Dashboard', descripcion: 'Reportes globales, dashboard operativo y panel del técnico.', pantallas: 'A1 · CO1 · T1', integrante: 4 },
  { ruta: '/workload', titulo: 'Carga del equipo', descripcion: 'Carga activa por técnico (0 a 5 solicitudes activas).', pantallas: 'CO4', integrante: 4 },
  { ruta: '/audit', titulo: 'Auditoría', descripcion: 'Registro inalterable de auditoría del sistema.', integrante: 4 },
  { ruta: '/notifications', titulo: 'Notificaciones', descripcion: 'Avisos del rol y panel rápido de la campana.', pantallas: 'A10 · CO7 · T4 · C4', integrante: 4 },
  { ruta: '/settings', titulo: 'Configuración', descripcion: 'Preferencias personales: apariencia, idioma y avisos.', pantallas: 'A11 · CO9 · T6 · C7' },
  { ruta: '/help', titulo: 'Ayuda', descripcion: 'Preguntas frecuentes, guías cortas y contacto con soporte.', pantallas: 'C6' },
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

            <Route path="/requests" element={<SolicitudesPage />} />
            <Route path="/requests/new" element={<NuevaSolicitudPage />} />
            <Route path="/requests/nueva" element={<Navigate to="/requests/new" replace />} />
            <Route path="/requests/:id" element={<SolicitudDetallePage />} />
            <Route path="/solicitudes" element={<Navigate to="/requests" replace />} />
            <Route path="/solicitudes/nueva" element={<Navigate to="/requests/new" replace />} />
            <Route path="/solicitudes/:id" element={<SolicitudDetallePage />} />

            <Route
              path="/availability"
              element={
                <RutaProtegida rolesPermitidos={['TECNICO']}>
                  <DisponibilidadPage />
                </RutaProtegida>
              }
            />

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
