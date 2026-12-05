import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { DisponibilidadPage } from './DisponibilidadPage.js';

const mocks = vi.hoisted(() => ({ obtener: vi.fn(), cambiarMiDisponibilidad: vi.fn(), user: { tecnicoId: 4 as number | null } }));

vi.mock('../services/tecnico.service.js', () => ({
  tecnicoService: { obtener: mocks.obtener, cambiarMiDisponibilidad: mocks.cambiarMiDisponibilidad },
}));

vi.mock('../../../shared/context/AuthContext.js', () => ({
  useAuth: () => ({
    user: { id: 11, email: 'carlos@example.test', nombre: 'Carlos Vera', rol: 'TECNICO', clienteId: null, tecnicoId: mocks.user.tecnicoId },
  }),
}));

const ficha = {
  id: 4,
  usuario_id: 11,
  nombre: 'Carlos Vera',
  email: 'carlos@example.test',
  cedula: '0912345678',
  telefono: null,
  disponible: true,
  max_solicitudes_activas: 5,
  carga_actual: 3,
  activo: true,
  especialidades: [{ id: 1, nombre: 'Redes' }],
};

describe('página de disponibilidad del técnico', () => {
  beforeEach(() => {
    mocks.obtener.mockReset();
    mocks.cambiarMiDisponibilidad.mockReset();
    mocks.user.tecnicoId = 4;
    mocks.obtener.mockResolvedValue(ficha);
  });

  it('muestra la carga, las especialidades y pausa las asignaciones con el interruptor', async () => {
    mocks.cambiarMiDisponibilidad.mockResolvedValue({ ...ficha, disponible: false });
    render(<DisponibilidadPage />);

    expect(await screen.findByText('3 de 5 activas')).toBeInTheDocument();
    expect(screen.getByText('Quedan 2 cupos')).toBeInTheDocument();
    expect(screen.getByText('Redes')).toBeInTheDocument();
    expect(mocks.obtener).toHaveBeenCalledWith(4);

    const interruptor = screen.getByRole('switch', { name: 'Disponible para asignaciones' });
    expect(interruptor).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(interruptor);

    await waitFor(() => expect(mocks.cambiarMiDisponibilidad).toHaveBeenCalledWith(false));
    expect(await screen.findByText(/Pausaste tus asignaciones/)).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Disponible para asignaciones' })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('En pausa')).toBeInTheDocument();
  });

  it('avisa cuando el técnico está en su límite de carga', async () => {
    mocks.obtener.mockResolvedValue({ ...ficha, carga_actual: 5 });
    render(<DisponibilidadPage />);
    expect(await screen.findByText(/Estás en tu límite/)).toBeInTheDocument();
    expect(screen.getByText('Al límite')).toBeInTheDocument();
  });

  it('muestra el error de la API si no se puede cambiar la disponibilidad', async () => {
    mocks.cambiarMiDisponibilidad.mockRejectedValue(new Error('fallo'));
    render(<DisponibilidadPage />);
    fireEvent.click(await screen.findByRole('switch', { name: 'Disponible para asignaciones' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('avisa si la cuenta no tiene ficha de técnico', () => {
    mocks.user.tecnicoId = null;
    render(<DisponibilidadPage />);
    expect(screen.getByText(/no tiene una ficha de técnico/)).toBeInTheDocument();
    expect(mocks.obtener).not.toHaveBeenCalled();
  });
});
