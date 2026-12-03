import { describe, expect, it, vi } from 'vitest';
import type { Clock, EventosSolicitud, HistorialSolicitudes, ParametrosOperativos } from '../../../src/shared/application/ports.js';
import type { UnitOfWork } from '../../../src/shared/application/unit-of-work.js';
import type { AuthUser } from '../../../src/shared/domain/auth-user.js';
import { BusinessRuleError, ForbiddenError, ValidationError } from '../../../src/shared/domain/errors.js';
import type { Solicitud } from '../../../src/modules/requests/domain/entities/solicitud.js';
import type {
  AsignacionRepository,
  SolicitudRepository,
  TecnicoAsignacionInfo,
  TecnicoAsignacionReader,
} from '../../../src/modules/requests/domain/interfaces/solicitud.repository.js';
import { AsignarTecnicoUseCase, SugerirTecnicosUseCase } from '../../../src/modules/requests/application/use-cases/asignar-tecnico.js';
import type { SolicitudDeps } from '../../../src/modules/requests/application/dto/solicitud.dto.js';

const now = new Date('2025-03-01T12:00:00Z');
const coordinador: AuthUser = {
  id: 2,
  email: 'coord@example.test',
  nombre: 'Coordinador',
  rol: 'COORDINADOR',
  clienteId: null,
  tecnicoId: null,
};
const cliente: AuthUser = {
  id: 10,
  email: 'cliente@example.test',
  nombre: 'Cliente',
  rol: 'CLIENTE',
  clienteId: 7,
  tecnicoId: null,
};

const aprobada: Solicitud = {
  id: 81,
  codigo: 'SG-00081',
  titulo: 'Revisar switch',
  descripcion: 'Switch sin enlace en piso 2.',
  equipo_afectado: 'Switch Cisco',
  cliente_id: 7,
  cliente_nombre: 'Empresa',
  sede_id: 9,
  sede_nombre: 'Sede central',
  categoria_id: 2,
  categoria_nombre: 'Redes',
  especialidad_id: 4,
  prioridad_id: 1,
  prioridad: 'MEDIA',
  prioridad_solicitada: 'MEDIA',
  horas_plazo: 24,
  estado: 'APROBADA',
  tecnico_id: null,
  tecnico_nombre: null,
  resolucion: null,
  fecha_limite: new Date(now.getTime() + 24 * 60 * 60 * 1000),
  fecha_resolucion: null,
  fecha_cierre: null,
  creado_por: 70,
  version: 1,
  created_at: now,
};

const tecnicoElegible: TecnicoAsignacionInfo = {
  id: 5,
  nombre: 'Carlos Técnico',
  activo: true,
  disponible: true,
  max_solicitudes_activas: 5,
  carga_actual: 2,
  especialidades: [4],
};

function makeDeps(solicitudInicial: Solicitud = aprobada) {
  const actualizada = {
    ...solicitudInicial,
    estado: solicitudInicial.estado === 'APROBADA' ? ('ASIGNADA' as const) : solicitudInicial.estado,
    tecnico_id: 5,
    tecnico_nombre: 'Carlos Técnico',
  };
  const repo: SolicitudRepository = {
    buscar: vi.fn().mockResolvedValueOnce(solicitudInicial).mockResolvedValueOnce(actualizada),
    listar: vi.fn(async () => ({ filas: [], total: 0 })),
    referencias: vi.fn(async () => ({})),
    horasPlazo: vi.fn(async () => 24),
    buscarDuplicadaAbierta: vi.fn(async () => undefined),
    crear: vi.fn(async () => solicitudInicial.id),
    actualizar: vi.fn(async () => {}),
    listarAdjuntos: vi.fn(async () => []),
    contarAdjuntos: vi.fn(async () => 0),
    crearAdjunto: vi.fn(async () => {}),
    buscarAdjunto: vi.fn(async () => undefined),
  };
  const asignaciones: AsignacionRepository = {
    listarPorSolicitud: vi.fn(async () => []),
    cerrarActiva: vi.fn(async () => {}),
    crear: vi.fn(async () => 101),
  };
  const tecnicos: TecnicoAsignacionReader = {
    buscarParaAsignacion: vi.fn(async () => tecnicoElegible),
    listarPorEspecialidad: vi.fn(async () => [
      { ...tecnicoElegible, id: 6, nombre: 'Lleno', carga_actual: 5 },
      tecnicoElegible,
    ]),
  };
  const historial: HistorialSolicitudes = { registrar: vi.fn(async () => {}), listar: vi.fn(async () => []) };
  const eventos: EventosSolicitud = { publicar: vi.fn(async () => {}) };
  const parametros: ParametrosOperativos = { numero: vi.fn(async (_c, d) => d) };
  const uow: UnitOfWork = { run: (work) => work(), afterCommit: () => {} };
  const clock: Clock = { now: () => now };
  const deps: SolicitudDeps = { repo, historial, eventos, parametros, uow, clock };
  return { deps, repo, asignaciones, tecnicos, historial, eventos };
}

describe('asignación de técnico a solicitud', () => {
  it('asigna un técnico elegible a una solicitud aprobada y pasa a ASIGNADA', async () => {
    const { deps, repo, asignaciones, tecnicos, historial, eventos } = makeDeps();
    const uc = new AsignarTecnicoUseCase(deps, asignaciones, tecnicos);

    const res = await uc.execute(coordinador, aprobada.id, { tecnico_id: 5 });

    expect(res.estado).toBe('ASIGNADA');
    expect(res.tecnico_id).toBe(5);
    expect(asignaciones.cerrarActiva).not.toHaveBeenCalled();
    expect(asignaciones.crear).toHaveBeenCalledWith(
      expect.objectContaining({ solicitudId: aprobada.id, tecnicoId: 5, asignadoPor: coordinador.id }),
    );
    expect(repo.actualizar).toHaveBeenCalledWith(aprobada.id, { estado: 'ASIGNADA', tecnicoId: 5 });
    expect(historial.registrar).toHaveBeenCalledWith(expect.objectContaining({ accion: 'ASIGNACION' }));
    expect(eventos.publicar).toHaveBeenCalledWith(expect.objectContaining({ tipo: 'ASIGNACION' }));
  });

  it('exige motivo de al menos 10 caracteres al reasignar y cierra la asignación previa', async () => {
    const yaAsignada: Solicitud = { ...aprobada, estado: 'EN_PROCESO', tecnico_id: 9, tecnico_nombre: 'Otro' };
    const { deps, asignaciones, tecnicos } = makeDeps(yaAsignada);
    const uc = new AsignarTecnicoUseCase(deps, asignaciones, tecnicos);

    await expect(uc.execute(coordinador, yaAsignada.id, { tecnico_id: 5, motivo: 'corto' })).rejects.toThrow(ValidationError);

    const { deps: deps2, asignaciones: asig2, tecnicos: tec2, historial } = makeDeps(yaAsignada);
    const uc2 = new AsignarTecnicoUseCase(deps2, asig2, tec2);
    await uc2.execute(coordinador, yaAsignada.id, { tecnico_id: 5, motivo: 'Reasignación por incapacidad del técnico.' });

    expect(asig2.cerrarActiva).toHaveBeenCalledWith(yaAsignada.id, now);
    expect(historial.registrar).toHaveBeenCalledWith(expect.objectContaining({ accion: 'REASIGNACION' }));
  });

  it('rechaza si el técnico no cumple elegibilidad o si el rol no es de gestión', async () => {
    const { deps, asignaciones, tecnicos } = makeDeps();
    (tecnicos.buscarParaAsignacion as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ...tecnicoElegible,
      disponible: false,
      especialidades: [],
      carga_actual: 5,
    });
    const uc = new AsignarTecnicoUseCase(deps, asignaciones, tecnicos);

    await expect(uc.execute(coordinador, aprobada.id, { tecnico_id: 5 })).rejects.toThrow(BusinessRuleError);
    await expect(uc.execute(cliente, aprobada.id, { tecnico_id: 5 })).rejects.toThrow(ForbiddenError);
  });

  it('lista técnicos sugeridos ordenando elegibles primero y por menor carga', async () => {
    const { deps, tecnicos } = makeDeps();
    const uc = new SugerirTecnicosUseCase(deps, tecnicos);

    const sugeridos = await uc.execute(coordinador, aprobada.id);

    expect(sugeridos).toHaveLength(2);
    expect(sugeridos[0]).toMatchObject({ id: 5, elegible: true, carga_actual: 2 });
    expect(sugeridos[1]).toMatchObject({ id: 6, elegible: false });
  });
});
