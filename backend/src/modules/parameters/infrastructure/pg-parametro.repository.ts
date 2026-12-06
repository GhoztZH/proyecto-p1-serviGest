import type { Database } from '../../../shared/db/database.js';
import type { Parametro, ParametroRepository } from '../domain/parametro.types.js';

export class PgParametroRepository implements ParametroRepository {
  constructor(private readonly db: Database) {}

  listar(): Promise<Parametro[]> {
    return this.db.query<Parametro>(`SELECT clave, valor, descripcion, updated_at FROM parametros ORDER BY clave`);
  }

  buscar(clave: string): Promise<Parametro | undefined> {
    return this.db.one<Parametro>(`SELECT clave, valor, descripcion, updated_at FROM parametros WHERE clave = $1`, [clave]);
  }

  async guardar(clave: string, valor: string, descripcion: string): Promise<void> {
    await this.db.execute(
      `INSERT INTO parametros (clave, valor, descripcion) VALUES ($1, $2, $3)
       ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor`,
      [clave, valor, descripcion],
    );
  }
}
