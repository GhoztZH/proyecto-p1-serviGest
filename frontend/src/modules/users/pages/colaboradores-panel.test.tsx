import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../../../shared/context/AuthContext.js';
import { UsuariosPage } from './UsuariosPage.js';

const mocks = vi.hoisted(() => ({
  listar: vi.fn(),
  crear: vi.fn(),
  actualizar: vi.fn(),
  eliminar: vi.fn(),
  crearTecnico: vi.fn(),
  especialidades: vi.fn(),
}));

vi.mock('../services/user.service.js', () => ({
  userService: { listar: mocks.listar, crear: mocks.crear, actualizar: mocks.actualizar, eliminar: mocks.eliminar, restablecerPassword: vi.fn() },
}));
vi.mock('../../technicians/services/tecnico.service.js', () => ({ tecnicoService: { crear: mocks.crearTecnico } }));
vi.mock('../../catalogs/services/catalogo.service.js', () => ({ catalogoService: { especialidades: mocks.especialidades } }));

const fila = (id: number, nombre: string, rol: 'ADMIN' | 'COORDINADOR' | 'TECNICO') => ({
  id, nombre, email: `${nombre.toLowerCase().replace(/\s/g, '.')}@example.test`, rol, activo: true, ultimo_acceso: null, created_at: '2025-01-01T00:00:00Z',
});
const yo = fila(1, 'Admin Actual', 'ADMIN');
const ana = fila(20, 'Ana Coord', 'COORDINADOR');
const luis = fila(30, 'Luis Tec', 'TECNICO');

const error409 = (motivo: string, message = 'conflicto') => ({ response: { status: 409, data: { error: { message, details: { motivo } } } } });

function montar() {
  localStorage.setItem('token', 'sesion');
  localStorage.setItem('user', JSON.stringify({ id: 1, email: yo.email, nombre: yo.nombre, rol: 'ADMIN', clienteId: null, tecnicoId: null }));
  return render(
    <AuthProvider>
      <MemoryRouter>
        <UsuariosPage />
      </MemoryRouter>
    </AuthProvider>,
  );
}
const editar = async (nombre: string) => {
  fireEvent.click(await screen.findByRole('button', { name: `Editar a ${nombre}` }));
};

beforeEach(() => {
  localStorage.clear();
  Object.values(mocks).forEach((m) => m.mockReset());
  mocks.listar.mockResolvedValue({ data: [yo, ana, luis], meta: { page: 1, limit: 10, total: 3, totalPages: 1 } });
  mocks.actualizar.mockResolvedValue({});
  mocks.eliminar.mockResolvedValue(undefined);
  mocks.crearTecnico.mockResolvedValue({ id: 9 });
  mocks.especialidades.mockResolvedValue([
    { id: 1, nombre: 'Redes y conectividad', descripcion: null, activo: true, total_tecnicos: 0, total_categorias: 3 },
    { id: 2, nombre: 'Climatización', descripcion: null, activo: true, total_tecnicos: 0, total_categorias: 2 },
  ]);
});

describe('crear colaborador con rol Técnico', () => {
  it('ofrece el rol Técnico y al elegirlo pide cédula, carga máxima y especialidades', async () => {
    montar();
    fireEvent.click(await screen.findByRole('button', { name: '+ Nuevo colaborador' }));
    const rol = screen.getByLabelText(/^Rol/) as HTMLSelectElement;
    expect(Array.from(rol.options).map((o) => o.textContent)).toEqual(['Coordinador', 'Administrador', 'Técnico']);
    expect(screen.queryByLabelText(/^Cédula/)).not.toBeInTheDocument();

    fireEvent.change(rol, { target: { value: 'TECNICO' } });
    expect(screen.getByLabelText(/^Cédula/)).toBeInTheDocument();
    expect(await screen.findByLabelText('Redes y conectividad')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Solicitudes activas como máximo/)).toHaveValue(5);
  });

  it('crea el técnico con su ficha (no usa el alta de cuentas internas)', async () => {
    montar();
    fireEvent.click(await screen.findByRole('button', { name: '+ Nuevo colaborador' }));
    fireEvent.change(screen.getByLabelText(/^Rol/), { target: { value: 'TECNICO' } });
    fireEvent.change(screen.getByLabelText(/Nombre completo/), { target: { value: 'Marta Salas' } });
    fireEvent.change(screen.getByLabelText(/Correo de acceso/), { target: { value: 'marta@odin.ec' } });
    fireEvent.change(screen.getByLabelText(/Contraseña inicial/), { target: { value: 'StrongPass9' } });
    fireEvent.change(screen.getByLabelText(/^Cédula/), { target: { value: '1712345678' } });
    fireEvent.click(await screen.findByLabelText('Climatización'));
    fireEvent.click(screen.getByRole('button', { name: 'Crear colaborador' }));

    await waitFor(() => expect(mocks.crearTecnico).toHaveBeenCalledOnce());
    expect(mocks.crearTecnico).toHaveBeenCalledWith({
      nombre: 'Marta Salas', email: 'marta@odin.ec', password: 'StrongPass9', cedula: '1712345678', telefono: undefined, max_solicitudes_activas: 5, especialidades: [2],
    });
    expect(mocks.crear).not.toHaveBeenCalled();
    await waitFor(() => expect(mocks.listar).toHaveBeenCalledTimes(2)); // la lista se recarga
  });

  it('no deja crear un técnico sin especialidad', async () => {
    montar();
    fireEvent.click(await screen.findByRole('button', { name: '+ Nuevo colaborador' }));
    fireEvent.change(screen.getByLabelText(/^Rol/), { target: { value: 'TECNICO' } });
    fireEvent.change(screen.getByLabelText(/Nombre completo/), { target: { value: 'Marta Salas' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear colaborador' }));
    expect(await screen.findByText('Elige al menos una especialidad')).toBeInTheDocument();
    expect(mocks.crearTecnico).not.toHaveBeenCalled();
  });

  it('muestra los errores de campo del servidor (p. ej. cédula inválida)', async () => {
    mocks.crearTecnico.mockRejectedValue({ response: { status: 422, data: { error: { message: 'Datos inválidos', details: [{ campo: 'cedula', mensaje: 'La cédula no es válida' }] } } } });
    montar();
    fireEvent.click(await screen.findByRole('button', { name: '+ Nuevo colaborador' }));
    fireEvent.change(screen.getByLabelText(/^Rol/), { target: { value: 'TECNICO' } });
    fireEvent.change(screen.getByLabelText(/Nombre completo/), { target: { value: 'Marta Salas' } });
    fireEvent.click(await screen.findByLabelText('Climatización'));
    fireEvent.click(screen.getByRole('button', { name: 'Crear colaborador' }));
    expect(await screen.findByText('La cédula no es válida')).toBeInTheDocument();
  });
});

describe('cambiar el rol', () => {
  it('un coordinador puede pasar a administrador y se envía solo el rol', async () => {
    montar();
    await editar('Ana Coord');
    const rol = screen.getByLabelText(/^Rol/) as HTMLSelectElement;
    expect(rol.tagName).toBe('SELECT');
    fireEvent.change(rol, { target: { value: 'ADMIN' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(mocks.actualizar).toHaveBeenCalledWith(20, { rol: 'ADMIN' }));
  });

  it('el rol de un técnico no es editable y explica por qué', async () => {
    montar();
    await editar('Luis Tec');
    expect(screen.getByLabelText(/^Rol/)).toBeDisabled();
    expect(screen.getByText('El rol de un técnico no se cambia: su ficha técnica depende de él.')).toBeInTheDocument();
  });

  it('tu propia cuenta no cambia de rol ni se puede eliminar', async () => {
    montar();
    await editar('Admin Actual');
    expect(screen.getByLabelText(/^Rol/)).toBeDisabled();
    expect(screen.getByText('No puedes cambiar tu propio rol.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Eliminar colaborador' })).not.toBeInTheDocument();
    expect(screen.getByText(/no puedes eliminarla ni desactivarla/)).toBeInTheDocument();
  });
});

describe('eliminar colaborador', () => {
  it('pide confirmación y elimina; la lista se recarga con el aviso', async () => {
    montar();
    await editar('Ana Coord');
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar colaborador' }));
    expect(screen.getByText('¿Eliminar a Ana Coord?')).toBeInTheDocument();
    expect(mocks.eliminar).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Sí, eliminar' }));
    await waitFor(() => expect(mocks.eliminar).toHaveBeenCalledWith(20));
    expect(await screen.findByText('Se eliminó la cuenta de Ana Coord.')).toBeInTheDocument();
    await waitFor(() => expect(mocks.listar).toHaveBeenCalledTimes(2));
  });

  it('"No, volver" cancela sin eliminar', async () => {
    montar();
    await editar('Ana Coord');
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar colaborador' }));
    fireEvent.click(screen.getByRole('button', { name: 'No, volver' }));
    expect(mocks.eliminar).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Eliminar colaborador' })).toBeInTheDocument();
  });

  it('con actividad registrada (409 HISTORIAL) lo explica y ofrece desactivar', async () => {
    mocks.eliminar.mockRejectedValue(error409('HISTORIAL'));
    montar();
    await editar('Ana Coord');
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar colaborador' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sí, eliminar' }));
    expect(await screen.findByText('Ana Coord tiene actividad registrada')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Desactivar colaborador' }));
    await waitFor(() => expect(mocks.actualizar).toHaveBeenCalledWith(20, { activo: false }));
    expect(await screen.findByText(/quedó desactivado/)).toBeInTheDocument();
  });

  it('otros errores (p. ej. último administrador) se muestran tal cual', async () => {
    mocks.eliminar.mockRejectedValue({ response: { status: 422, data: { error: { message: 'Debe existir al menos un administrador activo' } } } });
    montar();
    await editar('Ana Coord');
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar colaborador' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sí, eliminar' }));
    expect(await screen.findByText('Debe existir al menos un administrador activo')).toBeInTheDocument();
    expect(screen.queryByText(/tiene actividad registrada/)).not.toBeInTheDocument();
  });

  it('a un técnico se le remite a Fichas técnicas en lugar de ofrecer eliminar aquí', async () => {
    montar();
    await editar('Luis Tec');
    expect(screen.queryByRole('button', { name: 'Eliminar colaborador' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'fichas técnicas' })).toHaveAttribute('href', '/technicians?q=Luis%20Tec');
  });
});
