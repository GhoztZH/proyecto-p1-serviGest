import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FichaTecnicaTarjeta } from './PerfilTecnicoTarjeta.js';

const mocks = vi.hoisted(() => ({ obtener: vi.fn() }));
vi.mock('../services/tecnico.service.js', () => ({ tecnicoService: { obtener: mocks.obtener } }));

const ficha = {
  id: 4, usuario_id: 11, nombre: 'Carlos Vera', email: 'carlos@example.test', cedula: '0912345678', telefono: null,
  disponible: false, max_solicitudes_activas: 5, carga_actual: 3, activo: true,
  especialidades: [{ id: 1, nombre: 'Redes' }, { id: 2, nombre: 'Soporte' }],
};

describe('T5 · tarjeta Perfil técnico', () => {
  beforeEach(() => {
    mocks.obtener.mockReset();
  });

  it('muestra especialidades, capacidad, disponibilidad y el enlace a Disponibilidad', async () => {
    mocks.obtener.mockResolvedValue(ficha);
    render(<MemoryRouter><FichaTecnicaTarjeta tecnicoId={4} /></MemoryRouter>);

    expect(await screen.findByText('Redes')).toBeInTheDocument();
    expect(screen.getByText('Soporte')).toBeInTheDocument();
    expect(screen.getByText('Hasta 5')).toBeInTheDocument();
    expect(screen.getByText('No')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cambiar en Disponibilidad' })).toHaveAttribute('href', '/availability');
    expect(mocks.obtener).toHaveBeenCalledWith(4);
  });

  it('muestra el error si no se puede cargar la ficha', async () => {
    mocks.obtener.mockRejectedValue(new Error('fallo'));
    render(<MemoryRouter><FichaTecnicaTarjeta tecnicoId={4} /></MemoryRouter>);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('no consulta la API si la cuenta no tiene ficha de técnico', () => {
    render(<MemoryRouter><FichaTecnicaTarjeta tecnicoId={null} /></MemoryRouter>);
    expect(screen.getByText(/no tiene una ficha de técnico/)).toBeInTheDocument();
    expect(mocks.obtener).not.toHaveBeenCalled();
  });
});
