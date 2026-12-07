import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../../../shared/context/AuthContext.js';
import { esMatriz, separarMatrizYSedes } from '../../clients/utils.js';
import { NuevaSolicitudPage } from './NuevaSolicitudPage.js';

const mocks = vi.hoisted(() => ({ get: vi.fn(), crear: vi.fn() }));
vi.mock('../../../shared/api/client.js', () => ({ api: { get: mocks.get } }));
vi.mock('../services/solicitud.service.js', () => ({ solicitudService: { crear: mocks.crear } }));

const cliente = { id: 42, email: 'cliente@example.test', nombre: 'Cliente', rol: 'CLIENTE' as const, clienteId: 99, tecnicoId: null };
const sede = (id: number, nombre: string, activo = true) => ({ id, cliente_id: 99, nombre, direccion: `Dirección de ${nombre}`, activo });

const matriz = sede(1, 'Matriz');
const norte = sede(2, 'Sucursal Norte');
const sur = sede(3, 'Sucursal Sur');

function cargarApi(sedes: ReturnType<typeof sede>[]) {
  mocks.get.mockImplementation(async (url: string) => {
    if (url === '/clientes/99/sedes') return { data: { data: sedes } };
    if (url === '/catalogos/categorias') return { data: { data: [{ id: 5, nombre: 'Sin conexión a internet', activo: true }, { id: 6, nombre: 'Categoría retirada', activo: false }] } };
    if (url === '/catalogos/prioridades') return { data: { data: [{ id: 2, nombre: 'Media', codigo: 'MEDIA', horas_plazo: 24, orden: 2 }] } };
    return { data: { data: [] } };
  });
}

const montar = () =>
  render(
    <AuthProvider>
      <MemoryRouter>
        <NuevaSolicitudPage />
      </MemoryRouter>
    </AuthProvider>,
  );

const lugar = () => screen.getByLabelText(/^Lugar de atención/) as HTMLSelectElement;
// La lista de sedes es el único <select> que ofrece "Elige la sede".
const buscarSede = () => screen.queryAllByRole('combobox').find((el) => Array.from((el as HTMLSelectElement).options).some((o) => o.textContent === 'Elige la sede')) as HTMLSelectElement | undefined;
const sedeSelect = () => buscarSede()!;
const opciones = (el: HTMLSelectElement) => Array.from(el.options).map((o) => o.textContent);

async function llenarResto() {
  fireEvent.change(await screen.findByLabelText(/^Categoría/), { target: { value: '5' } });
  fireEvent.change(screen.getByLabelText(/^Prioridad/), { target: { value: '2' } });
  fireEvent.change(screen.getByLabelText(/^Equipo afectado/), { target: { value: 'Router principal' } });
  fireEvent.change(screen.getByLabelText(/^Título/), { target: { value: 'Sin internet en recepción' } });
  fireEvent.change(screen.getByLabelText(/^Descripción/), { target: { value: 'Desde esta mañana no hay internet.' } });
}
const enviar = () => fireEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }));

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('token', 'sesion');
  localStorage.setItem('user', JSON.stringify(cliente));
  mocks.get.mockReset();
  mocks.crear.mockReset().mockResolvedValue({ id: 77 });
  cargarApi([matriz, norte, sur]);
});

describe('helpers de matriz y sedes', () => {
  it('esMatriz ignora mayúsculas y espacios', () => {
    expect(esMatriz({ nombre: 'Matriz' })).toBe(true);
    expect(esMatriz({ nombre: '  MATRIZ ' })).toBe(true);
    expect(esMatriz({ nombre: 'Matriz Norte' })).toBe(false);
  });

  it('separarMatrizYSedes aparta la matriz y descarta las inactivas', () => {
    const r = separarMatrizYSedes([norte, matriz, sede(4, 'Antigua', false), sur]);
    expect(r.matriz?.id).toBe(1);
    expect(r.sedes.map((s) => s.id)).toEqual([2, 3]);
    expect(separarMatrizYSedes([sede(1, 'Matriz', false)]).matriz).toBeUndefined();
  });
});

describe('Nueva solicitud · lugar de atención (matriz o sede)', () => {
  it('ofrece "Matriz" y "Sede", sin preseleccionar nada y sin mostrar la lista de sedes', async () => {
    montar();
    await waitFor(() => expect(opciones(lugar())).toEqual(['Elige el lugar', 'Matriz', 'Sede']));
    expect(lugar().value).toBe('');
    expect(buscarSede()).toBeUndefined();
  });

  it('al elegir "Sede" aparece la lista con las sedes del cliente (sin la matriz)', async () => {
    montar();
    await waitFor(() => expect(opciones(lugar())).toContain('Sede'));
    fireEvent.change(lugar(), { target: { value: 'SEDE' } });
    const sedes = sedeSelect();
    expect(opciones(sedes)).toEqual(['Elige la sede', 'Sucursal Norte', 'Sucursal Sur']);
  });

  it('al volver a "Matriz" la lista de sedes se oculta y se limpia la elección', async () => {
    montar();
    await waitFor(() => expect(opciones(lugar())).toContain('Sede'));
    fireEvent.change(lugar(), { target: { value: 'SEDE' } });
    fireEvent.change(sedeSelect(), { target: { value: '3' } });
    fireEvent.change(lugar(), { target: { value: 'MATRIZ' } });
    expect(buscarSede()).toBeUndefined();
  });

  it('no deja enviar sin elegir el lugar', async () => {
    montar();
    await waitFor(() => expect(opciones(lugar())).toContain('Matriz'));
    await llenarResto();
    enviar();
    expect(await screen.findByText('Elige si la atención es en la matriz o en una sede')).toBeInTheDocument();
    expect(mocks.crear).not.toHaveBeenCalled();
  });

  it('con "Sede" elegida pero sin escoger cuál, tampoco envía', async () => {
    montar();
    await waitFor(() => expect(opciones(lugar())).toContain('Sede'));
    await llenarResto();
    fireEvent.change(lugar(), { target: { value: 'SEDE' } });
    enviar();
    // Aparece como opción del selector y como mensaje de error del campo.
    expect(await screen.findAllByText('Elige la sede')).toHaveLength(2);
    expect(mocks.crear).not.toHaveBeenCalled();
  });

  it('en la matriz envía el id de la matriz', async () => {
    montar();
    await waitFor(() => expect(opciones(lugar())).toContain('Matriz'));
    await llenarResto();
    fireEvent.change(lugar(), { target: { value: 'MATRIZ' } });
    enviar();
    await waitFor(() => expect(mocks.crear).toHaveBeenCalledOnce());
    expect(mocks.crear.mock.calls[0]![0]).toMatchObject({ sede_id: 1, categoria_id: 5, prioridad_id: 2 });
  });

  it('en una sede envía el id de esa sede', async () => {
    montar();
    await waitFor(() => expect(opciones(lugar())).toContain('Sede'));
    await llenarResto();
    fireEvent.change(lugar(), { target: { value: 'SEDE' } });
    fireEvent.change(sedeSelect(), { target: { value: '3' } });
    enviar();
    await waitFor(() => expect(mocks.crear).toHaveBeenCalledOnce());
    expect(mocks.crear.mock.calls[0]![0].sede_id).toBe(3);
  });

  it('si el cliente solo tiene matriz, no ofrece "Sede"; si solo tiene sedes, no ofrece "Matriz"', async () => {
    cargarApi([matriz]);
    const a = montar();
    await waitFor(() => expect(opciones(lugar())).toEqual(['Elige el lugar', 'Matriz']));
    a.unmount();

    cargarApi([norte, sur]);
    montar();
    await waitFor(() => expect(opciones(lugar())).toEqual(['Elige el lugar', 'Sede']));
  });

  it('ignora las sedes inactivas', async () => {
    cargarApi([matriz, sede(9, 'Sede cerrada', false)]);
    montar();
    await waitFor(() => expect(opciones(lugar())).toEqual(['Elige el lugar', 'Matriz']));
  });

  it('sin matriz ni sedes avisa y bloquea el campo', async () => {
    cargarApi([]);
    montar();
    expect(await screen.findByText('Sin matriz ni sedes registradas')).toBeInTheDocument();
    expect(lugar()).toBeDisabled();
    expect(opciones(lugar())).toEqual(['Sin lugares registrados']);
  });

  it('precarga solo la preferencia explícita del cliente (sede predeterminada)', async () => {
    localStorage.setItem('servigest.preferencias.42', JSON.stringify({ sedePredeterminada: '2' }));
    montar();
    await waitFor(() => expect(lugar().value).toBe('SEDE'));
    expect((sedeSelect() as HTMLSelectElement).value).toBe('2');
  });

  it('las categorías retiradas (inactivas) no se ofrecen', async () => {
    montar();
    const categoria = (await screen.findByLabelText(/^Categoría/)) as HTMLSelectElement;
    await waitFor(() => expect(opciones(categoria)).toContain('Sin conexión a internet'));
    expect(opciones(categoria)).not.toContain('Categoría retirada');
  });
});
