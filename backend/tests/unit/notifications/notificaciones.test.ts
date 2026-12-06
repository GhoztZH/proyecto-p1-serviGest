import { describe, expect, it, vi } from 'vitest';
import type { EventoSolicitud } from '../../../src/shared/application/ports.js';
import { NotificacionService, NotificadorSolicitudes } from '../../../src/modules/notifications/application/notificacion.service.js';
import { construirNotificaciones, sinActor } from '../../../src/modules/notifications/application/reglas-notificacion.js';
import type { Destinatarios, NotificacionRepository } from '../../../src/modules/notifications/domain/notificacion.types.js';
import { NotFoundError } from '../../../src/shared/domain/errors.js';

const dest: Destinatarios = { gestion: [1, 2], cliente: 30, tecnico: 11, tecnicoAnterior: 12 };

const evento = (over: Partial<EventoSolicitud> & { estado?: string } = {}): EventoSolicitud => {
  const { estado, ...resto } = over;
  return {
    tipo: 'CAMBIO_ESTADO',
    actorId: 99,
    actorNombre: 'Ana',
    solicitud: { id: 7, codigo: 'SOL-0007', titulo: 'Impresora', clienteId: 3, tecnicoId: 4, estado: estado ?? 'EN_PROCESO' },
    ...resto,
  };
};
const usuarios = (e: EventoSolicitud, d = dest) => construirNotificaciones(e, d).map((n) => n.usuarioId).sort((a, b) => a - b);

describe('sinActor', () => {
  it('quita nulos, duplicados y al actor', () => {
    expect(sinActor(5, [1, null, 1, 5, 2])).toEqual([1, 2]);
    expect(sinActor(5, [])).toEqual([]);
  });
});

describe('construirNotificaciones: quién recibe cada evento', () => {
  it('REGISTRO avisa a gestión (no al actor si es de gestión)', () => {
    expect(usuarios(evento({ tipo: 'REGISTRO', actorId: 99 }))).toEqual([1, 2]);
    expect(usuarios(evento({ tipo: 'REGISTRO', actorId: 1 }))).toEqual([2]);
  });

  it('CAMBIO_ESTADO avisa a cliente y técnico; a gestión solo al resolver o cancelar', () => {
    expect(usuarios(evento({ estado: 'EN_PROCESO' }))).toEqual([11, 30]);
    expect(usuarios(evento({ estado: 'RESUELTA' }))).toEqual([1, 2, 11, 30]);
    expect(usuarios(evento({ estado: 'CANCELADA' }))).toEqual([1, 2, 11, 30]);
  });

  it('CAMBIO_ESTADO: el actor no se notifica a sí mismo (técnico que cambia el estado)', () => {
    expect(usuarios(evento({ actorId: 11, estado: 'EN_PROCESO' }))).toEqual([30]);
  });

  it('CAMBIO_ESTADO sin técnico asignado ni usuario de cliente no genera avisos nulos', () => {
    expect(construirNotificaciones(evento(), { gestion: [], cliente: null, tecnico: null, tecnicoAnterior: null })).toEqual([]);
  });

  it('ASIGNACION avisa a técnico y cliente', () => {
    expect(usuarios(evento({ tipo: 'ASIGNACION' }))).toEqual([11, 30]);
  });

  it('REASIGNACION avisa al técnico nuevo, al anterior (con otro texto) y al cliente', () => {
    const items = construirNotificaciones(evento({ tipo: 'REASIGNACION' }), dest);
    expect(items.map((n) => n.usuarioId).sort((a, b) => a - b)).toEqual([11, 12, 30]);
    expect(items.find((n) => n.usuarioId === 12)!.mensaje).toContain('ya no está a tu cargo');
  });

  it('REASIGNACION al mismo técnico no le avisa dos veces', () => {
    expect(usuarios(evento({ tipo: 'REASIGNACION' }), { ...dest, tecnicoAnterior: 11 })).toEqual([11, 30]);
  });

  it('COMENTARIO y ADJUNTO avisan a cliente y técnico', () => {
    expect(usuarios(evento({ tipo: 'COMENTARIO' }))).toEqual([11, 30]);
    expect(usuarios(evento({ tipo: 'ADJUNTO' }))).toEqual([11, 30]);
  });

  it('REAPERTURA avisa al técnico y a gestión, no al cliente', () => {
    expect(usuarios(evento({ tipo: 'REAPERTURA' }))).toEqual([1, 2, 11]);
  });

  it('cada aviso lleva tipo, solicitud y texto con el código; los estados se muestran legibles', () => {
    const [n] = construirNotificaciones(evento({ estado: 'PENDIENTE_INFO', actorId: 11 }), dest);
    expect(n).toMatchObject({ tipo: 'CAMBIO_ESTADO', solicitudId: 7, usuarioId: 30 });
    expect(n!.mensaje).toBe('SOL-0007 pasó a «Pendiente de información» por Ana');
    expect(construirNotificaciones(evento({ estado: 'DESCONOCIDO' }), dest)[0]!.mensaje).toContain('«DESCONOCIDO»');
  });

  it('un tipo de evento desconocido no genera nada', () => {
    expect(construirNotificaciones(evento({ tipo: 'OTRO' as never }), dest)).toEqual([]);
  });
});

function repoFalso(over: Partial<NotificacionRepository> = {}): NotificacionRepository {
  return {
    listar: vi.fn(async () => ({ data: [], total: 0, noLeidas: 0 })),
    marcarLeida: vi.fn(async () => true),
    marcarTodas: vi.fn(async () => 0),
    crear: vi.fn(async () => {}),
    destinatarios: vi.fn(async () => dest),
    ...over,
  };
}

describe('NotificacionService', () => {
  it('listar entrega meta + noLeidas (contador de la campana) y calcula el offset', async () => {
    const repo = repoFalso({ listar: vi.fn(async () => ({ data: [], total: 25, noLeidas: 4 })) });
    const r = await new NotificacionService(repo).listar(30, true, { page: 2, limit: 10 });
    expect(repo.listar).toHaveBeenCalledWith(30, true, 10, 10);
    expect(r).toMatchObject({ noLeidas: 4, meta: { page: 2, limit: 10, total: 25, totalPages: 3 } });
  });

  it('marcarLeida responde 404 si no existe o es de otro usuario', async () => {
    const svc = new NotificacionService(repoFalso({ marcarLeida: vi.fn(async () => false) }));
    await expect(svc.marcarLeida(5, 30)).rejects.toThrow(NotFoundError);
  });

  it('marcarLeida pasa el usuario autenticado (un usuario no puede tocar avisos ajenos)', async () => {
    const repo = repoFalso();
    await new NotificacionService(repo).marcarLeida(5, 30);
    expect(repo.marcarLeida).toHaveBeenCalledWith(5, 30);
  });

  it('marcarTodas devuelve cuántas había sin leer', async () => {
    expect(await new NotificacionService(repoFalso({ marcarTodas: vi.fn(async () => 3) })).marcarTodas(30)).toEqual({ marcadas: 3 });
  });
});

describe('NotificadorSolicitudes', () => {
  const uow = () => {
    const pendientes: Array<() => void | Promise<void>> = [];
    return {
      afterCommit: (cb: () => void | Promise<void>) => void pendientes.push(cb),
      ejecutar: async () => {
        for (const p of pendientes) await p();
      },
    };
  };

  it('no escribe nada hasta que la transacción se confirma', async () => {
    const repo = repoFalso();
    const u = uow();
    await new NotificadorSolicitudes(repo, u).publicar(evento({ tipo: 'COMENTARIO' }));
    expect(repo.crear).not.toHaveBeenCalled();
    await u.ejecutar();
    expect(repo.crear).toHaveBeenCalledTimes(1);
    expect(vi.mocked(repo.crear).mock.calls[0]![0]).toHaveLength(2);
  });

  it('resuelve destinatarios con la solicitud y el técnico anterior del evento', async () => {
    const repo = repoFalso();
    const u = uow();
    await new NotificadorSolicitudes(repo, u).publicar(evento({ tipo: 'REASIGNACION', tecnicoAnteriorId: 8 }));
    await u.ejecutar();
    expect(repo.destinatarios).toHaveBeenCalledWith(expect.objectContaining({ id: 7, clienteId: 3, tecnicoId: 4 }), 8);
  });

  it('si nadie debe recibir el aviso no inserta', async () => {
    const repo = repoFalso({ destinatarios: vi.fn(async () => ({ gestion: [], cliente: null, tecnico: null, tecnicoAnterior: null })) });
    const u = uow();
    await new NotificadorSolicitudes(repo, u).publicar(evento());
    await u.ejecutar();
    expect(repo.crear).not.toHaveBeenCalled();
  });
});
