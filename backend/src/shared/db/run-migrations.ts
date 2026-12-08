import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { pool } from './connection.js';

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

/**
 * Aplica, en orden alfabético y dentro de una transacción cada una, las migraciones
 * .sql de `migrations/` que todavía no estén registradas en `schema_migrations`.
 *
 * Uso: npm run migrate (ver backend/package.json). Idempotente: se puede correr
 * tantas veces como se quiera, solo aplica lo que falte.
 */
async function runMigrations(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        nombre_archivo VARCHAR(255) PRIMARY KEY,
        aplicada_en    TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const aplicadas = new Set(
      (await client.query<{ nombre_archivo: string }>('SELECT nombre_archivo FROM schema_migrations')).rows.map(
        (f) => f.nombre_archivo,
      ),
    );

    const archivos = (await readdir(MIGRATIONS_DIR))
      .filter((f) => f.endsWith('.sql'))
      .sort((a, b) => a.localeCompare(b));

    if (archivos.length === 0) {
      console.log('No hay archivos de migración en', MIGRATIONS_DIR);
      return;
    }

    let aplicadasEnEstaCorrida = 0;
    for (const archivo of archivos) {
      if (aplicadas.has(archivo)) continue;

      const sql = await readFile(path.join(MIGRATIONS_DIR, archivo), 'utf-8');
      console.log(`Aplicando ${archivo}...`);
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (nombre_archivo) VALUES ($1)', [archivo]);
        await client.query('COMMIT');
        aplicadasEnEstaCorrida += 1;
        console.log(`  OK: ${archivo}`);
      } catch (error) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw new Error(`Falló la migración ${archivo}: ${(error as Error).message}`, { cause: error });
      }
    }

    console.log(
      aplicadasEnEstaCorrida === 0
        ? 'Base de datos ya estaba al día; no se aplicó ninguna migración.'
        : `Migraciones aplicadas: ${aplicadasEnEstaCorrida}/${archivos.length}.`,
    );
  } finally {
    client.release();
    await pool.end();
  }
}

runMigrations().catch((error) => {
  console.error('Error ejecutando migraciones:', error);
  process.exit(1);
});
