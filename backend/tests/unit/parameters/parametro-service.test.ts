import { describe, expect, it, vi } from 'vitest';
import type { AuthUser } from '../../../src/shared/domain/auth-user.js';
import { NotFoundError, ValidationError } from '../../../src/shared/domain/errors.js';
import { ParametroService } from '../../../src/modules/parameters/application/parametro.service.js';
import type { Parametro, ParametroRepository } from '../../../src/modules/parameters/domain/parametro.types.js';

const admin: AuthUser = { id: 1, email: 'admin@example.test', nombre: 'Admin', rol: 'ADMIN', clienteId: null, tecnicoId: null };

function makeService(inicial: Parametro[] = []) {
  const filas = new Map(inicial.map((p) => [p.clave, p]));
  const repo: ParametroRepository = {
    listar: vi.fn(async () => [...filas.values()]),
    buscar: vi.fn(async (clave) => filas.get(clave)),
    guardar: vi.fn(async (clave, valor, descripcion) => {
      filas.set(clave, { clave, valor, descripcion, updated_at: new Date() });
    }),
  };
  const audit = { registrar: vi.fn(async () => {}) };
  return { service: new ParametroService(repo, audit, { run: async (w) => w(), afterCommit: vi.fn() }), repo, audit };
}

describe('parametro service', () => {
  it('lists known parameters with stored values or defaults', async () => {
    const { service } = makeService([{ clave: 'UMBRAL_POR_VENCER_PCT', valor: '20', descripcion: 'x', updated_at: new Date() }]);
    const lista = await service.listar();
    expect(lista.find((p) => p.clave === 'UMBRAL_POR_VENCER_PCT')?.valor).toBe('20');
    expect(lista.find((p) => p.clave === 'MAX_ADJUNTOS_POR_SOLICITUD')?.valor).toBe('5');
  });

  it('validates the key and the value range before saving', async () => {
    const { service, repo } = makeService();
    await expect(service.actualizar('NO_EXISTE', '1', { actor: admin })).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.actualizar('UMBRAL_POR_VENCER_PCT', 'abc', { actor: admin })).rejects.toBeInstanceOf(ValidationError);
    await expect(service.actualizar('UMBRAL_POR_VENCER_PCT', '150', { actor: admin })).rejects.toBeInstanceOf(ValidationError);
    expect(repo.guardar).not.toHaveBeenCalled();
    await expect(service.actualizar('UMBRAL_POR_VENCER_PCT', '30', { actor: admin })).resolves.toMatchObject({ valor: '30' });
  });

  it('serves numbers to other modules with a fallback', async () => {
    const { service } = makeService([{ clave: 'MAX_ADJUNTOS_POR_SOLICITUD', valor: '8', descripcion: null, updated_at: null }]);
    await expect(service.numero('MAX_ADJUNTOS_POR_SOLICITUD', 5)).resolves.toBe(8);
    await expect(service.numero('UMBRAL_POR_VENCER_PCT', 25)).resolves.toBe(25);
  });
});
