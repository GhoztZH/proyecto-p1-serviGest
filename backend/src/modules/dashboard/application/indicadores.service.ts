import type { Clock, ParametrosOperativos } from '../../../shared/application/ports.js';
import type { AuthUser } from '../../../shared/domain/auth-user.js';
import type { Indicadores, IndicadoresRepository } from '../domain/indicadores.types.js';
import { armarIndicadores, puedeVerCarga, resolverFiltros, type ConsultaIndicadores } from './indicadores.rules.js';

const UMBRAL_POR_DEFECTO = 25;

export class IndicadoresService {
  constructor(
    private readonly repo: IndicadoresRepository,
    private readonly parametros: ParametrosOperativos,
    private readonly clock: Clock,
    private readonly zonaHoraria: string,
  ) {}

  async obtener(user: AuthUser, consulta: ConsultaIndicadores): Promise<Indicadores> {
    const umbral = await this.parametros.numero('UMBRAL_POR_VENCER_PCT', UMBRAL_POR_DEFECTO);
    const filtro = resolverFiltros(consulta, user, this.clock.now(), this.zonaHoraria, umbral);
    return armarIndicadores(filtro, await this.repo.consultar(filtro), puedeVerCarga(user));
  }
}
