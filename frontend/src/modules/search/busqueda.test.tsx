import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { BuscadorGlobal } from './components/BuscadorGlobal.js';
import { aResultados, buscar, gruposPermitidos, MIN_CARACTERES, POR_GRUPO, rutaSolicitudes } from './services/busqueda.service.js';
import { useBusquedaDeUrl } from '../../shared/hooks/useBusquedaDeUrl.js';

const mocks = vi.hoisted(() => ({ get: vi.fn(), user: { rol: 'ADMIN' as string } }));

vi.mock('../../shared/api/client.js', () => ({ api: { get: mocks.get }, limpiarParams: (p: unknown) => p }));
vi.mock('../../shared/context/AuthContext.js', () => ({ useAuth: () => ({ user: { id: 1, nombre: 'A', rol: mocks.user.rol } }) }));

const respuesta = (data: Record<string, unknown>[]) => ({ data: { data } });
const porUrl: Record<string, Record<string, unknown>[]> = {
  '/solicitudes': [{ id: 7, codigo: 'SOL-0007', titulo: 'Impresora rota', cliente_nombre: 'ACME' }],
  '/clientes': [{ id: 3, razon_social: 'ACME S.A.', identificacion: '1790012345001' }],
  '/tecnicos': [{ id: 4, nombre: 'Carlos Vera', email: 'carlos@odin.ec' }],
  '/usuarios': [{ id: 9, nombre: 'Ana', email: 'ana@odin.ec', rol: 'COORDINADOR' }],
};

beforeEach(() => {
  mocks.get.mockReset().mockImplementation(async (url: string) => respuesta(porUrl[url] ?? []));
  mocks.user.rol = 'ADMIN';
});

describe('servicio de búsqueda', () => {
  it('cada rol consulta solo los módulos que puede ver', () => {
    expect(gruposPermitidos('ADMIN')).toEqual(['Solicitudes', 'Clientes', 'Técnicos', 'Usuarios']);
    expect(gruposPermitidos('COORDINADOR')).toEqual(['Solicitudes', 'Clientes', 'Técnicos']);
    expect(gruposPermitidos('TECNICO')).toEqual(['Solicitudes']);
    expect(gruposPermitidos('CLIENTE')).toEqual(['Solicitudes']);
  });

  it('con menos de 2 caracteres (o solo espacios) no llama a la API', async () => {
    expect(MIN_CARACTERES).toBe(2);
    expect(await buscar('ADMIN', 'a')).toEqual([]);
    expect(await buscar('ADMIN', '   ')).toEqual([]);
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it('el ADMIN consulta los 4 endpoints con q recortado y el CLIENTE solo solicitudes', async () => {
    const r = await buscar('ADMIN', '  acme ');
    expect(mocks.get.mock.calls.map((c) => c[0])).toEqual(['/solicitudes', '/clientes', '/tecnicos', '/usuarios']);
    expect(mocks.get).toHaveBeenCalledWith('/clientes', { params: { q: 'acme', limit: POR_GRUPO, page: 1 }, silencioso: true });
    expect(r.map((x) => x.grupo)).toEqual(['Solicitudes', 'Clientes', 'Técnicos', 'Usuarios']);
    mocks.get.mockClear();
    await buscar('CLIENTE', 'acme');
    expect(mocks.get.mock.calls.map((c) => c[0])).toEqual(['/solicitudes']);
  });

  it('si un módulo falla, los demás resultados se conservan', async () => {
    mocks.get.mockImplementation(async (url: string) => {
      if (url === '/clientes') throw new Error('500');
      return respuesta(porUrl[url] ?? []);
    });
    const r = await buscar('ADMIN', 'acme');
    expect(r.map((x) => x.grupo)).toEqual(['Solicitudes', 'Técnicos', 'Usuarios']);
  });

  it('aResultados arma título, detalle y ruta; limita a 5 y codifica el texto en la URL', () => {
    expect(aResultados('Solicitudes', porUrl['/solicitudes']!, 'x')[0]).toMatchObject({ titulo: 'SOL-0007 · Impresora rota', detalle: 'ACME', ruta: '/requests/7' });
    expect(aResultados('Clientes', porUrl['/clientes']!, 'acme & co')[0]!.ruta).toBe('/clients?q=acme%20%26%20co');
    expect(aResultados('Usuarios', porUrl['/usuarios']!, 'ana')[0]).toMatchObject({ detalle: 'ana@odin.ec · COORDINADOR', ruta: '/users?q=ana' });
    const muchas = Array.from({ length: 9 }, (_, id) => ({ id }));
    expect(aResultados('Técnicos', muchas, 'q')).toHaveLength(POR_GRUPO);
    expect(aResultados('Técnicos', [{ id: 1, nombre: null }], 'q')[0]!.titulo).toBe('');
    expect(rutaSolicitudes('a b')).toBe('/requests?q=a%20b');
  });
});

function Ubicacion() {
  const l = useLocation();
  return <div data-testid="ruta">{l.pathname + l.search}</div>;
}
const montar = () =>
  render(
    <MemoryRouter>
      <BuscadorGlobal />
      <Ubicacion />
    </MemoryRouter>,
  );
const escribir = (v: string) => fireEvent.change(screen.getByRole('combobox', { name: 'Buscar en el sistema' }), { target: { value: v } });

describe('BuscadorGlobal', () => {
  it('muestra resultados agrupados y navega al elegir uno', async () => {
    montar();
    escribir('acme');
    expect(await screen.findByText('SOL-0007 · Impresora rota')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Clientes' })).toBeInTheDocument();
    fireEvent.click(screen.getByText('ACME S.A.'));
    expect(screen.getByTestId('ruta')).toHaveTextContent('/clients?q=acme');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('con 1 solo carácter no consulta ni abre el panel', async () => {
    montar();
    escribir('a');
    await act(async () => { await new Promise((r) => setTimeout(r, 400)); });
    expect(mocks.get).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('teclado: ↓ selecciona, Enter abre; Enter sin selección abre la bandeja filtrada; Esc cierra', async () => {
    montar();
    const campo = screen.getByRole('combobox');
    escribir('acme');
    await screen.findByText('SOL-0007 · Impresora rota');
    fireEvent.keyDown(campo, { key: 'ArrowDown' });
    expect(screen.getAllByRole('option')[0]).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(campo, { key: 'ArrowUp' }); // da la vuelta al último
    expect(screen.getAllByRole('option').at(-1)).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(campo, { key: 'ArrowDown' }); // vuelve al primero
    fireEvent.keyDown(campo, { key: 'Enter' });
    expect(screen.getByTestId('ruta')).toHaveTextContent('/requests/7');

    escribir('impresora');
    await screen.findByRole('listbox');
    fireEvent.keyDown(campo, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    fireEvent.keyDown(campo, { key: 'Enter' });
    expect(screen.getByTestId('ruta')).toHaveTextContent('/requests?q=impresora');
  });

  it('sin resultados lo indica y ofrece ver todas las solicitudes', async () => {
    mocks.get.mockResolvedValue(respuesta([]));
    montar();
    escribir('zzz');
    expect(await screen.findByText('Sin resultados para «zzz»')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ver todas las solicitudes/ }));
    expect(screen.getByTestId('ruta')).toHaveTextContent('/requests?q=zzz');
  });

  it('el atajo "/" enfoca el campo salvo que ya se esté escribiendo en otro', () => {
    montar();
    fireEvent.keyDown(document.body, { key: '/' });
    expect(screen.getByRole('combobox')).toHaveFocus();
  });

  it('un CLIENTE solo ve resultados de solicitudes', async () => {
    mocks.user.rol = 'CLIENTE';
    montar();
    escribir('acme');
    await screen.findByText('SOL-0007 · Impresora rota');
    expect(screen.queryByRole('group', { name: 'Clientes' })).not.toBeInTheDocument();
  });
});

describe('useBusquedaDeUrl', () => {
  const Pagina = ({ alAplicar }: { alAplicar: (q: string) => void }) => {
    useBusquedaDeUrl(alAplicar);
    return null;
  };

  it('con q en la URL inicial lo aplica una sola vez', () => {
    const aplicar = vi.fn();
    render(
      <MemoryRouter initialEntries={['/lista?q=acme%20sa']}>
        <Pagina alAplicar={aplicar} />
      </MemoryRouter>,
    );
    expect(aplicar).toHaveBeenCalledTimes(1);
    expect(aplicar).toHaveBeenCalledWith('acme sa');
  });
});
