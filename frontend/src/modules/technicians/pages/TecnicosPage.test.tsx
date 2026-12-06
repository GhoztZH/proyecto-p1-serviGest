import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TecnicosPage } from './TecnicosPage.js';

const mocks = vi.hoisted(() => ({
  listar: vi.fn(),
  crear: vi.fn(),
  actualizar: vi.fn(),
  especialidades: vi.fn(),
  solicitudes: vi.fn(),
  rol: { valor: 'ADMIN' as 'ADMIN' | 'COORDINADOR' },
}));

vi.mock('../services/tecnico.service.js', () => ({
  tecnicoService: { listar: mocks.listar, crear: mocks.crear, actualizar: mocks.actualizar, eliminar: vi.fn() },
}));
vi.mock('../../catalogs/services/catalogo.service.js', () => ({
  catalogoService: { especialidades: mocks.especialidades },
}));
vi.mock('../../requests/services/solicitud.service.js', () => ({
  solicitudService: { listar: mocks.solicitudes },
}));
vi.mock('../../../shared/context/AuthContext.js', () => ({
  useAuth: () => ({ user: { id: 1, email: 'a@x.test', nombre: 'Ana', rol: mocks.rol.valor, clienteId: null, tecnicoId: null } }),
}));

const carlos = {
  id: 4, usuario_id: 11, nombre: 'Carlos Vera', email: 'carlos@example.test', cedula: '0912345675', telefono: null,
  disponible: true, max_solicitudes_activas: 5, carga_actual: 5, activo: true, especialidades: [{ id: 1, nombre: 'Redes' }],
};
const pagina = (data: unknown[]) => ({ data, meta: { page: 1, limit: 10, total: data.length, totalPages: 1 } });

describe('A5 / CO5 · Técnicos', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((m) => typeof m === 'function' && m.mockReset());
    mocks.listar.mockResolvedValue(pagina([carlos]));
    mocks.especialidades.mockResolvedValue([
      { id: 1, nombre: 'Redes', descripcion: null, activo: true, total_tecnicos: 1, total_categorias: 1 },
      { id: 2, nombre: 'Soporte', descripcion: null, activo: true, total_tecnicos: 0, total_categorias: 0 },
    ]);
    mocks.solicitudes.mockResolvedValue(pagina([]));
  });

  it('muestra indicadores y carga, y el ADMIN registra un técnico', async () => {
    mocks.rol.valor = 'ADMIN';
    mocks.crear.mockResolvedValue({ ...carlos, id: 9 });
    render(<MemoryRouter><TecnicosPage /></MemoryRouter>);

    expect(await screen.findByText('Carlos Vera')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Carga de Carlos Vera' })).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByText('En su límite de carga')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '+ Nuevo técnico' }));
    fireEvent.change(screen.getByLabelText(/Nombre completo/), { target: { value: 'Ana Ruiz' } });
    fireEvent.change(screen.getByLabelText(/Correo de acceso/), { target: { value: 'ana@example.test' } });
    fireEvent.change(screen.getByLabelText(/Contraseña inicial/), { target: { value: 'Segura2026' } });
    fireEvent.change(screen.getByLabelText(/Cédula/), { target: { value: '1710034065' } });
    fireEvent.click(screen.getByLabelText('Soporte'));
    fireEvent.click(screen.getByRole('button', { name: 'Registrar técnico' }));

    await waitFor(() =>
      expect(mocks.crear).toHaveBeenCalledWith({
        nombre: 'Ana Ruiz',
        email: 'ana@example.test',
        password: 'Segura2026',
        cedula: '1710034065',
        telefono: '',
        max_solicitudes_activas: 5,
        especialidades: [2],
      }),
    );
    expect(await screen.findByText('Se registró al técnico Ana Ruiz.')).toBeInTheDocument();
  });

  it('el ADMIN cambia la disponibilidad desde la tabla', async () => {
    mocks.rol.valor = 'ADMIN';
    mocks.actualizar.mockResolvedValue({ ...carlos, disponible: false });
    render(<MemoryRouter><TecnicosPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('switch', { name: 'Disponibilidad de Carlos Vera' }));
    await waitFor(() => expect(mocks.actualizar).toHaveBeenCalledWith(4, { disponible: false }));
  });

  it('el COORDINADOR solo consulta: sin alta ni interruptores', async () => {
    mocks.rol.valor = 'COORDINADOR';
    render(<MemoryRouter><TecnicosPage /></MemoryRouter>);
    expect(await screen.findByText('Carlos Vera')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Nuevo técnico' })).not.toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver a Carlos Vera' }));
    expect(await screen.findByText('No tiene solicitudes activas.')).toBeInTheDocument();
    expect(mocks.solicitudes).toHaveBeenCalledWith(expect.objectContaining({ tecnico_id: 4 }));
  });
});
