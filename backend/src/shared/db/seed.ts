import { Argon2Hasher } from '../../modules/auth/index.js';
import { pool } from './connection.js';

const PASSWORD_PRUEBA = 'Odin2026';

/**
 * Catálogo base de servicios: especialidades y las categorías que cada una atiende.
 * Es lo que ve el cliente al registrar una solicitud, y define qué técnicos pueden atenderla.
 */
export const CATALOGO_SERVICIOS: Record<string, string[]> = {
  'Redes y conectividad': ['Sin conexión a internet', 'Wi-Fi inestable o lento', 'Configuración de red y VPN'],
  'Equipos de cómputo': ['Computador no enciende', 'Lentitud o fallas de software', 'Instalación de software'],
  'Impresión y periféricos': ['Impresora no imprime', 'Atasco o fallas de papel', 'Periférico sin respuesta'],
  'Climatización': ['Aire acondicionado no enfría', 'Mantenimiento preventivo de climatización'],
  'Electricidad': ['Falla eléctrica o cortes de energía', 'Revisión de UPS y tableros'],
  'Seguridad y CCTV': ['Cámara sin imagen', 'Control de acceso con fallas'],
};

/** Especialidades del técnico de prueba (tecnico@odin.ec). */
const ESPECIALIDADES_TECNICO_PRUEBA = ['Redes y conectividad', 'Equipos de cómputo', 'Impresión y periféricos'];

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

    // 3. Prioridades base (SLA en horas; alineado con los wireframes de Figma)
    await client.query(`
      INSERT INTO prioridades (codigo, nombre, horas_plazo, orden) VALUES
        ('BAJA', 'Baja', 72, 1),
        ('MEDIA', 'Media', 48, 2),
        ('ALTA', 'Alta', 24, 3),
        ('CRITICA', 'Crítica', 8, 4)
      ON CONFLICT (codigo) DO NOTHING
    `);

    // 3b. Catálogo de servicios: especialidades y categorías (idempotente)
    for (const [especialidad, categorias] of Object.entries(CATALOGO_SERVICIOS)) {
      const esp = await client.query<{ id: number }>(
        `INSERT INTO especialidades (nombre) VALUES ($1)
         ON CONFLICT (LOWER(nombre)) DO UPDATE SET activo = TRUE
         RETURNING id`,
        [especialidad],
      );
      for (const categoria of categorias) {
        await client.query(
          `INSERT INTO categorias_servicio (nombre, especialidad_id) VALUES ($1, $2)
           ON CONFLICT (LOWER(nombre)) DO NOTHING`,
          [categoria, esp.rows[0]!.id],
        );
      }
    }

    // 4. Usuarios de prueba (contraseña común: Odin2026)
    const usuarios = [
      { email: 'admin@odin.ec', nombre: 'Administrador ODÍN', rol: 'ADMIN' },
      { email: 'coordinador@odin.ec', nombre: 'Coordinador Operativo', rol: 'COORDINADOR' },
      { email: 'tecnico@odin.ec', nombre: 'Técnico de Campo', rol: 'TECNICO' },
      { email: 'cliente@odin.ec', nombre: 'Cliente Empresarial', rol: 'CLIENTE' },
      { email: 'carlos.vera@odin.ec', nombre: 'Carlos Vera', rol: 'TECNICO' },
      { email: 'santalucia@odin.ec', nombre: 'Clínica Santa Lucía', rol: 'CLIENTE' },
      { email: 'andina@odin.ec', nombre: 'Comercial Andina', rol: 'CLIENTE' },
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

    // 5. Perfil técnico para tecnico@odin.ec
    const tecnicoUserId = idsPorEmail.get('tecnico@odin.ec')!;
    await client.query(
      `INSERT INTO tecnicos (usuario_id, cedula, telefono, disponible, max_solicitudes_activas, activo)
       VALUES ($1, '0999999991', '0990000001', TRUE, 5, TRUE)
       ON CONFLICT (usuario_id) DO NOTHING`,
      [tecnicoUserId],
    );

    const tecnicoRes = await client.query<{ id: number }>('SELECT id FROM tecnicos WHERE usuario_id = $1', [tecnicoUserId]);
    await client.query(
      `INSERT INTO tecnico_especialidades (tecnico_id, especialidad_id)
       SELECT $1, e.id FROM especialidades e WHERE e.nombre = ANY($2::text[])
       ON CONFLICT DO NOTHING`,
      [tecnicoRes.rows[0]!.id, ESPECIALIDADES_TECNICO_PRUEBA],
    );

    // 5b. Segundo técnico: Carlos Vera (climatización y electricidad)
    await client.query(
      `INSERT INTO tecnicos (usuario_id, cedula, telefono, disponible, max_solicitudes_activas, activo)
       VALUES ($1, '1734920091', '0991234567', TRUE, 5, TRUE)
       ON CONFLICT (usuario_id) DO NOTHING`,
      [idsPorEmail.get('carlos.vera@odin.ec')!],
    );
    const carlosRes = await client.query<{ id: number }>('SELECT id FROM tecnicos WHERE usuario_id = $1', [idsPorEmail.get('carlos.vera@odin.ec')!]);
    await client.query(
      `INSERT INTO tecnico_especialidades (tecnico_id, especialidad_id)
       SELECT $1, e.id FROM especialidades e WHERE e.nombre = ANY($2::text[])
       ON CONFLICT DO NOTHING`,
      [carlosRes.rows[0]!.id, ['Climatización', 'Electricidad']],
    );

    // 6. Perfil cliente, su matriz y una sede adicional para cliente@odin.ec
    const clienteUserId = idsPorEmail.get('cliente@odin.ec')!;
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
       VALUES ($1, 'Matriz', 'Av. Principal 100', TRUE), ($1, 'Sucursal Norte', 'Av. de los Shyris 450 y Naciones Unidas', TRUE)
       ON CONFLICT DO NOTHING`,
      [clienteId],
    );

    // 6b. Otros dos clientes, cada uno con su matriz
    const otrosClientes = [
      { correo: 'santalucia@odin.ec', identificacion: '1736381458001', razon: 'Clínica Santa Lucía S.A.', contacto: 'contacto@santalucia.ec', telefono: '022345678', direccion: 'Av. 10 de Agosto N35-120, Quito' },
      { correo: 'andina@odin.ec', identificacion: '0930469507001', razon: 'Comercial Andina Cía. Ltda.', contacto: 'contacto@andina.ec', telefono: '042876543', direccion: 'Av. Francisco de Orellana 215, Guayaquil' },
    ];
    for (const o of otrosClientes) {
      const fila = await client.query<{ id: number }>(
        `INSERT INTO clientes (usuario_id, identificacion, razon_social, email, telefono, direccion, activo)
         VALUES ($1, $2, $3, $4, $5, $6, TRUE)
         ON CONFLICT (usuario_id) DO UPDATE SET activo = TRUE
         RETURNING id`,
        [idsPorEmail.get(o.correo)!, o.identificacion, o.razon, o.contacto, o.telefono, o.direccion],
      );
      await client.query(
        `INSERT INTO sedes (cliente_id, nombre, direccion, activo) VALUES ($1, 'Matriz', $2, TRUE)
         ON CONFLICT DO NOTHING`,
        [fila.rows[0]!.id, o.direccion],
      );
    }

    await client.query('COMMIT');
    console.log('Seed completado correctamente. Usuarios de prueba listos (contraseña: Odin2026).');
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
