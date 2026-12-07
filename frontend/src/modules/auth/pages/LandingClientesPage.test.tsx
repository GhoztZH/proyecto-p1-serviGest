import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from '../../../shared/context/AuthContext.js';
import { LandingClientesPage } from './LandingClientesPage.js';

const mocks = vi.hoisted(() => ({ login: vi.fn() }));

vi.mock('../services/auth.service.js', () => ({
  authService: { login: mocks.login },
}));

const profile = {
  id: 42,
  email: 'cliente@example.test',
  nombre: 'Cliente',
  rol: 'CLIENTE' as const,
  clienteId: 7,
  tecnicoId: null,
};

function SessionDestination() {
  const { user } = useAuth();
  return <div>Sesión iniciada: {user?.nombre}</div>;
}

describe('landing de clientes', () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.login.mockReset();
  });

  it('muestra la presentación y permite iniciar sesión desde la tarjeta embebida', async () => {
    mocks.login.mockResolvedValue({ token: 'jwt-token', usuario: profile });
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={[{ pathname: '/login/clientes', state: { desde: '/requests' } }]}>
          <Routes>
            <Route path="/login/clientes" element={<LandingClientesPage />} />
            <Route path="/requests" element={<SessionDestination />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(screen.getByRole('heading', { name: /Nosotros nos encargamos del resto/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Inicia sesión' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Correo de acceso/), { target: { value: profile.email } });
    fireEvent.change(screen.getByLabelText(/Contraseña/), { target: { value: 'StrongPass9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(await screen.findByText('Sesión iniciada: Cliente')).toBeInTheDocument();
    expect(mocks.login).toHaveBeenCalledWith(profile.email, 'StrongPass9');
  });

  it('permite cambiar entre los roles presentados', () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/login/clientes']}>
          <Routes>
            <Route path="/login/clientes" element={<LandingClientesPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(screen.getByText('Reporta y da seguimiento sin llamadas')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Técnico' }));
    expect(screen.getByText('Trabaja en campo sin perder el hilo')).toBeInTheDocument();
  });
});
