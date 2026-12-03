import { Argon2Hasher } from '../../modules/auth/index.js';
import { pool } from './connection.js';

const PASSWORD_PRUEBA = 'Servigest2026';

async function seed(): Promise<void> {
  const hasher = new Argon2Hasher();
  const passwordHash = await hasher.hash(PASSWORD_PRUEBA);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Roles base
    await client.query(`
      INSERT INTO roles (codigo, nombre) VALUES
        ('ADMIN', 'Administrador'),
        ('COORDINADOR', 'Coordinador'),
        ('TECNICO', 'Técnico'),
        ('CLIENTE', 'Cliente')
      ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre
    `);

    // 2. Estados del ciclo de vida de solicitudes
    await client.query(`
      INSERT INTO estados (codigo, nombre, es_final, orden) VALUES
        ('REGISTRADA', 'Registrada', FALSE, 1),
        ('APROBADA', 'Aprobada', FALSE, 2),
        ('ASIGNADA', 'Asignada', FALSE, 3),
        ('EN_PROCESO', 'En proceso', FALSE, 4),
        ('PENDIENTE_INFO', 'Pendiente de información', FALSE, 5),
        ('RESUELTA', 'Resuelta', FALSE, 6),
        ('CERRADA', 'Cerrada', TRUE, 7),
        ('CANCELADA', 'Cancelada', TRUE, 8)
      ON CONFLICT (codigo) DO UPDATE
        SET nombre = EXCLUDED.nombre,
            es_final = EXCLUDED.es_final,
            orden = EXCLUDED.orden
    `);

    // 3. Prioridades base
    await client.query(`
      INSERT INTO prioridades (codigo, nombre, horas_plazo, orden) VALUES
        ('BAJA', 'Baja', 72, 1),
        ('MEDIA', 'Media', 24, 2),
        ('ALTA', 'Alta', 8, 3),
        ('CRITICA', 'Crítica', 4, 4)
      ON CONFLICT (codigo) DO NOTHING
    `);

    // 4. Usuarios de prueba (contraseña común: Servigest2026)
    const usuarios = [
      { email: 'admin@servigest.ec', nombre: 'Administrador ServiGest', rol: 'ADMIN' },
      { email: 'coordinador@servigest.ec', nombre: 'Coordinador Operativo', rol: 'COORDINADOR' },
      { email: 'tecnico@servigest.ec', nombre: 'Técnico de Campo', rol: 'TECNICO' },
      { email: 'cliente@servigest.ec', nombre: 'Cliente Empresarial', rol: 'CLIENTE' },
    ];

    const idsPorEmail = new Map<string, number>();

    for (const u of usuarios) {
      const res = await client.query<{ id: number }>(
        `INSERT INTO usuarios (email, password_hash, nombre, rol_id, activo)
         VALUES ($1, $2, $3, (SELECT id FROM roles WHERE codigo = $4), TRUE)
         ON CONFLICT (email) DO UPDATE
           SET password_hash = EXCLUDED.password_hash,
               nombre = EXCLUDED.nombre,
               rol_id = EXCLUDED.rol_id,
               activo = TRUE
         RETURNING id`,
        [u.email, passwordHash, u.nombre, u.rol],
      );
      idsPorEmail.set(u.email, res.rows[0]!.id);
    }

    // 5. Perfil técnico para tecnico@servigest.ec
    const tecnicoUserId = idsPorEmail.get('tecnico@servigest.ec')!;
    await client.query(
      `INSERT INTO tecnicos (usuario_id, cedula, telefono, disponible, max_solicitudes_activas, activo)
       VALUES ($1, '0999999991', '0990000001', TRUE, 5, TRUE)
       ON CONFLICT (usuario_id) DO NOTHING`,
      [tecnicoUserId],
    );

    // 6. Perfil cliente y sede principal para cliente@servigest.ec
    const clienteUserId = idsPorEmail.get('cliente@servigest.ec')!;
    const clienteRes = await client.query<{ id: number }>(
      `INSERT INTO clientes (usuario_id, identificacion, razon_social, email, telefono, direccion, activo)
       VALUES ($1, '0999999999001', 'Empresa Demo S.A.', 'contacto@empresademo.ec', '042000000', 'Av. Principal 100', TRUE)
       ON CONFLICT (usuario_id) DO UPDATE SET activo = TRUE
       RETURNING id`,
      [clienteUserId],
    );
    const clienteId = clienteRes.rows[0]!.id;

    await client.query(
      `INSERT INTO sedes (cliente_id, nombre, direccion, activo)
       VALUES ($1, 'Matriz', 'Av. Principal 100', TRUE)
       ON CONFLICT DO NOTHING`,
      [clienteId],
    );

    await client.query('COMMIT');
    console.log('Seed completado correctamente. Usuarios de prueba listos (contraseña: Servigest2026).');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((error) => {
  console.error('Error ejecutando seed:', error);
  process.exit(1);
});
