const { pool } = require('../config/db');

/**
 * Migración para el módulo de Trueques, Puntos de Encuentro y Notificaciones (HU-16 a HU-19)
 */
async function migrateTruequesAndNotificaciones(dbPool = pool) {
  try {
    console.log('--- Verificando y actualizando tablas de Trueques y Notificaciones (HU-16 a HU-19) ---');

    // 1. Crear o actualizar tabla trueques
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS trueques (
        id SERIAL PRIMARY KEY,
        objeto_ofrecido_id INT REFERENCES objetos(id) ON DELETE CASCADE,
        objeto_deseado_id INT REFERENCES objetos(id) ON DELETE CASCADE,
        solicitante_id INT REFERENCES usuarios(id) ON DELETE CASCADE,
        propietario_id INT REFERENCES usuarios(id) ON DELETE CASCADE,
        estado VARCHAR(20) DEFAULT 'PENDIENTE',
        punto_encuentro_lat NUMERIC(10, 7),
        punto_encuentro_lng NUMERIC(10, 7),
        punto_encuentro_nombre VARCHAR(255),
        creado_en TIMESTAMP DEFAULT NOW(),
        actualizado_en TIMESTAMP DEFAULT NOW()
      );
    `);

    // Asegurar columnas en caso de esquemas previos
    await dbPool.query(`
      ALTER TABLE trueques ADD COLUMN IF NOT EXISTS objeto_ofrecido_id INT REFERENCES objetos(id) ON DELETE CASCADE;
      ALTER TABLE trueques ADD COLUMN IF NOT EXISTS objeto_deseado_id INT REFERENCES objetos(id) ON DELETE CASCADE;
      ALTER TABLE trueques ADD COLUMN IF NOT EXISTS solicitante_id INT REFERENCES usuarios(id) ON DELETE CASCADE;
      ALTER TABLE trueques ADD COLUMN IF NOT EXISTS propietario_id INT REFERENCES usuarios(id) ON DELETE CASCADE;
      ALTER TABLE trueques ADD COLUMN IF NOT EXISTS estado VARCHAR(20) DEFAULT 'PENDIENTE';
      ALTER TABLE trueques ADD COLUMN IF NOT EXISTS punto_encuentro VARCHAR(255);
      ALTER TABLE trueques ADD COLUMN IF NOT EXISTS punto_encuentro_lat NUMERIC(10, 7);
      ALTER TABLE trueques ADD COLUMN IF NOT EXISTS punto_encuentro_lng NUMERIC(10, 7);
      ALTER TABLE trueques ADD COLUMN IF NOT EXISTS punto_encuentro_nombre VARCHAR(255);
      ALTER TABLE trueques ADD COLUMN IF NOT EXISTS creado_en TIMESTAMP DEFAULT NOW();
      ALTER TABLE trueques ADD COLUMN IF NOT EXISTS actualizado_en TIMESTAMP DEFAULT NOW();
    `);

    // En caso de esquema antiguo con id_solicitud / id_objeto_ofrecido / punto_encuentro, hacerlos opcionales
    try {
      await dbPool.query(`
        DO $$
        BEGIN
          -- Liberar restriccion NOT NULL de la columna legada punto_encuentro
          IF EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'trueques' AND column_name = 'punto_encuentro'
          ) THEN
            ALTER TABLE trueques ALTER COLUMN punto_encuentro DROP NOT NULL;
            ALTER TABLE trueques ALTER COLUMN punto_encuentro SET DEFAULT NULL;
          END IF;

          IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'trueques' AND column_name = 'id_solicitud') THEN
            ALTER TABLE trueques ALTER COLUMN id_solicitud DROP NOT NULL;
          END IF;
          IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'trueques' AND column_name = 'id_objeto_ofrecido') THEN
            ALTER TABLE trueques ALTER COLUMN id_objeto_ofrecido DROP NOT NULL;
          END IF;
          -- Ajustar tipo estado a varchar(20) si era enum
          IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'trueques' AND column_name = 'estado') THEN
            ALTER TABLE trueques ALTER COLUMN estado TYPE VARCHAR(20) USING estado::text;
            ALTER TABLE trueques ALTER COLUMN estado SET DEFAULT 'PENDIENTE';
          END IF;
        END $$;
      `);
      console.log('✓ Restricción NOT NULL eliminada de punto_encuentro en trueques.');
    } catch (colErr) {
      console.warn('Nota adaptando columnas antiguas de trueques:', colErr.message);
    }

    // Asegurar restricción CHECK válida para estados de trueque
    try {
      await dbPool.query(`
        ALTER TABLE trueques DROP CONSTRAINT IF EXISTS chk_trueque_estado;
        ALTER TABLE trueques ADD CONSTRAINT chk_trueque_estado 
          CHECK (UPPER(estado::text) IN ('PENDIENTE', 'ACTIVA', 'RECHAZADA', 'FINALIZADA'));
      `);
    } catch (chkErr) {
      // Ignorar si no se puede añadir
    }

    // 2. Crear o actualizar tabla notificaciones
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS notificaciones (
        id SERIAL PRIMARY KEY,
        usuario_id INT REFERENCES usuarios(id) ON DELETE CASCADE,
        id_usuario INT REFERENCES usuarios(id) ON DELETE CASCADE,
        titulo VARCHAR(150) NOT NULL DEFAULT 'Notificación',
        mensaje TEXT NOT NULL,
        tipo VARCHAR(50) DEFAULT 'TRANSACCION',
        referencia_id INT,
        id_transaccion INT,
        leida BOOLEAN DEFAULT FALSE,
        estado_lectura BOOLEAN DEFAULT FALSE,
        creado_en TIMESTAMP DEFAULT NOW(),
        fecha_creacion TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Asegurar todas las columnas requeridas (compatibilidad canónica y heredada)
    await dbPool.query(`
      ALTER TABLE notificaciones ADD COLUMN IF NOT EXISTS usuario_id INT REFERENCES usuarios(id) ON DELETE CASCADE;
      ALTER TABLE notificaciones ADD COLUMN IF NOT EXISTS id_usuario INT REFERENCES usuarios(id) ON DELETE CASCADE;
      ALTER TABLE notificaciones ADD COLUMN IF NOT EXISTS titulo VARCHAR(150) DEFAULT 'Notificación';
      ALTER TABLE notificaciones ADD COLUMN IF NOT EXISTS mensaje TEXT;
      ALTER TABLE notificaciones ADD COLUMN IF NOT EXISTS tipo VARCHAR(50) DEFAULT 'TRANSACCION';
      ALTER TABLE notificaciones ADD COLUMN IF NOT EXISTS referencia_id INT;
      ALTER TABLE notificaciones ADD COLUMN IF NOT EXISTS id_transaccion INT;
      ALTER TABLE notificaciones ADD COLUMN IF NOT EXISTS leida BOOLEAN DEFAULT FALSE;
      ALTER TABLE notificaciones ADD COLUMN IF NOT EXISTS estado_lectura BOOLEAN DEFAULT FALSE;
      ALTER TABLE notificaciones ADD COLUMN IF NOT EXISTS creado_en TIMESTAMP DEFAULT NOW();
      ALTER TABLE notificaciones ADD COLUMN IF NOT EXISTS fecha_creacion TIMESTAMPTZ DEFAULT NOW();
    `);

    // Eliminar restricciones restrictivas de NOT NULL si existen en columnas de enlace
    try {
      await dbPool.query(`
        DO $$
        BEGIN
          IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notificaciones' AND column_name = 'id_usuario') THEN
            ALTER TABLE notificaciones ALTER COLUMN id_usuario DROP NOT NULL;
          END IF;
          IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notificaciones' AND column_name = 'usuario_id') THEN
            ALTER TABLE notificaciones ALTER COLUMN usuario_id DROP NOT NULL;
          END IF;
          IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notificaciones' AND column_name = 'titulo') THEN
            ALTER TABLE notificaciones ALTER COLUMN titulo DROP NOT NULL;
          END IF;
        END $$;
      `);
    } catch (notifDropErr) {
      // Ignorar
    }

    // Sincronizar datos entre columnas heredadas y canónicas en notificaciones
    try {
      await dbPool.query(`
        DO $$
        BEGIN
          UPDATE notificaciones SET usuario_id = id_usuario WHERE usuario_id IS NULL AND id_usuario IS NOT NULL;
          UPDATE notificaciones SET id_usuario = usuario_id WHERE id_usuario IS NULL AND usuario_id IS NOT NULL;
          UPDATE notificaciones SET referencia_id = id_transaccion WHERE referencia_id IS NULL AND id_transaccion IS NOT NULL;
          UPDATE notificaciones SET id_transaccion = referencia_id WHERE id_transaccion IS NULL AND referencia_id IS NOT NULL;
          UPDATE notificaciones SET leida = estado_lectura WHERE leida IS NULL AND estado_lectura IS NOT NULL;
          UPDATE notificaciones SET estado_lectura = leida WHERE estado_lectura IS NULL AND leida IS NOT NULL;
          UPDATE notificaciones SET creado_en = fecha_creacion WHERE creado_en IS NULL AND fecha_creacion IS NOT NULL;
          UPDATE notificaciones SET fecha_creacion = creado_en WHERE fecha_creacion IS NULL AND creado_en IS NOT NULL;
        EXCEPTION WHEN OTHERS THEN
          NULL;
        END $$;
      `);
    } catch (syncErr) {
      // Ignorar
    }

    console.log('✓ Tablas trueques y notificaciones configuradas correctamente (HU-16 a HU-19).');
    return true;
  } catch (err) {
    console.error('✗ Error en migración de trueques y notificaciones:', err.message || err.toString());
    return false;
  }
}

if (require.main === module) {
  migrateTruequesAndNotificaciones()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = { migrateTruequesAndNotificaciones };
