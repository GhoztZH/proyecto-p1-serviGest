import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../../../shared/context/AuthContext.js';
import { guardarAvisoSesion, tomarAvisoSesion } from '../../../shared/utils/avisoSesion.js';
import { LoginPage } from './LoginPage.js';
import { PerfilPage } from './PerfilPage.js';

const mocks = vi.hoisted(() => ({ cambiarPassword: vi.fn(), login: vi.fn() }));
vi.mock('../services/auth.service.js', () => ({
  authService: { cambiarPassword: mocks.cambiarPassword, login: mocks.login, actualizarPerfil: vi.fn() },
}));

const admin = { id: 1, email: 'admin@odin.ec', nombre: 'Administrador', rol: 'ADMIN' as const, clienteId: null, tecnicoId: null };

function montar(ruta: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[ruta]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/profile" element={<PerfilPage />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  mocks.cambiarPassword.mockReset();
  mocks.login.mockReset();
});

describe('aviso de sesión', () => {
  it('se entrega una sola vez', () => {
    guardarAvisoSesion('Tu contraseña cambió. Inicia sesión de nuevo');
    expect(tomarAvisoSesion()).toBe('Tu contraseña cambió. Inicia sesión de nuevo');
    expect(tomarAvisoSesion()).toBeNull();
  });

  it('el login muestra el motivo del cierre de sesión', () => {
    guardarAvisoSesion('Tu contraseña cambió. Inicia sesión de nuevo');
    montar('/login');
    expect(screen.getByText('Tu sesión se cerró')).toBeInTheDocument();
    expect(screen.getByText('Tu contraseña cambió. Inicia sesión de nuevo')).toBeInTheDocument();
  });

  it('sin aviso pendiente el login no muestra nada extra', () => {
    montar('/login');
    expect(screen.queryByText('Tu sesión se cerró')).not.toBeInTheDocument();
  });
});

describe('cambiar la propia contraseña', () => {
  const abrirYEnviar = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    fireEvent.change(screen.getByLabelText(/^Contraseña actual/), { target: { value: 'Odin2026' } });
    fireEvent.change(screen.getByLabelText(/^Nueva contraseña/), { target: { value: 'Nueva2026x' } });
    fireEvent.change(screen.getByLabelText(/^Confirmar nueva contraseña/), { target: { value: 'Nueva2026x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar contraseña' }));
  };

  it('cierra la sesión y lleva al login con el aviso', async () => {
    localStorage.setItem('token', 'jwt-viejo');
    localStorage.setItem('user', JSON.stringify(admin));
    mocks.cambiarPassword.mockResolvedValue(undefined);
    montar('/profile');

    abrirYEnviar();

    expect(await screen.findByText('Tu contraseña se actualizó. Inicia sesión con la nueva contraseña.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeInTheDocument();
    expect(mocks.cambiarPassword).toHaveBeenCalledWith('Odin2026', 'Nueva2026x');
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });

  it('si el cambio falla, la sesión sigue abierta y se muestra el error', async () => {
    localStorage.setItem('token', 'jwt-viejo');
    localStorage.setItem('user', JSON.stringify(admin));
    mocks.cambiarPassword.mockRejectedValue({ response: { data: { error: { message: 'La contraseña actual no es correcta' } } } });
    montar('/profile');

    abrirYEnviar();

    expect(await screen.findByText('La contraseña actual no es correcta')).toBeInTheDocument();
    expect(localStorage.getItem('token')).toBe('jwt-viejo');
    expect(sessionStorage.getItem('avisoLogin')).toBeNull();
  });
});
