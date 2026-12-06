const { pool } = require('../config/db');

/**
 * Migración para el Módulo de Administración, Moderación y Reportes (HU-25 a HU-27)
 */
async function migrateAdminAndReportes(dbPool = pool) {
  try {
    console.log('--- Verificando y actualizando esquema de Administración y Reportes (HU-25 a HU-27) ---');

    // 1. Campos de estado y rol en la tabla de usuarios (HU-25)
    // Asignación segura de es_admin basada en la columna rol sin casteos vacíos
    await dbPool.query(`
      DO $$
      BEGIN
        -- Agregar columnas si no existen
        ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS activo BOOLEAN DEFAULT TRUE;
        ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS es_admin BOOLEAN DEFAULT FALSE;

        -- Marcar es_admin = TRUE para los registros que explícitamente tengan rol = 'admin'
        UPDATE usuarios 
        SET es_admin = TRUE 
        WHERE (rol::text = 'admin' OR rol::text = 'ADMIN') 
          AND (es_admin IS FALSE OR es_admin IS NULL);

        -- Asegurar que los demás registros queden activos
        UPDATE usuarios 
        SET activo = TRUE 
        WHERE activo IS NULL;

        -- Asegurar que es_admin tenga valor booleano definido
        UPDATE usuarios 
        SET es_admin = FALSE 
        WHERE es_admin IS NULL;
      END $$;
    `);
    console.log('✓ Campos de administración (activo, es_admin) sincronizados correctamente.');

    // 2. Campo de visibilidad de moderación y compatibilidad de propietario en objetos (HU-26, HU-07, HU-08)
    await dbPool.query(`
      ALTER TABLE objetos ADD COLUMN IF NOT EXISTS oculto BOOLEAN DEFAULT FALSE;
      UPDATE objetos SET oculto = FALSE WHERE oculto IS NULL;

      -- Asegurar compatibilidad de columnas de propietario y ubicación/coordenadas en objetos
      ALTER TABLE objetos ADD COLUMN IF NOT EXISTS usuario_id INT REFERENCES usuarios(id) ON DELETE CASCADE;
      ALTER TABLE objetos ADD COLUMN IF NOT EXISTS id_propietario INT REFERENCES usuarios(id) ON DELETE CASCADE;
      ALTER TABLE objetos ADD COLUMN IF NOT EXISTS propietario_id INT REFERENCES usuarios(id) ON DELETE CASCADE;
      ALTER TABLE objetos ADD COLUMN IF NOT EXISTS creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;
      ALTER TABLE objetos ADD COLUMN IF NOT EXISTS direccion TEXT;
      ALTER TABLE objetos ADD COLUMN IF NOT EXISTS latitud NUMERIC(10, 7);
      ALTER TABLE objetos ADD COLUMN IF NOT EXISTS longitud NUMERIC(10, 7);

      UPDATE objetos SET usuario_id = id_usuario WHERE usuario_id IS NULL AND id_usuario IS NOT NULL;
      UPDATE objetos SET id_propietario = id_usuario WHERE id_propietario IS NULL AND id_usuario IS NOT NULL;
      UPDATE objetos SET propietario_id = id_usuario WHERE propietario_id IS NULL AND id_usuario IS NOT NULL;
      UPDATE objetos SET creado_en = fecha_publicacion WHERE creado_en IS NULL AND fecha_publicacion IS NOT NULL;
      UPDATE objetos SET direccion = ubicacion WHERE direccion IS NULL AND ubicacion IS NOT NULL;
    `);
    console.log('✓ Columna `oculto`, propietario y ubicación/coordenadas aseguradas en tabla `objetos`.');

    // 3. Tabla de reportes por incumplimientos (HU-27)
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS reportes (
        id SERIAL PRIMARY KEY,
        reportante_id INT REFERENCES usuarios(id) ON DELETE CASCADE,
        id_usuario_reportante INT REFERENCES usuarios(id) ON DELETE CASCADE,
        objeto_id INT REFERENCES objetos(id) ON DELETE CASCADE,
        id_objeto INT REFERENCES objetos(id) ON DELETE CASCADE,
        usuario_reportado_id INT REFERENCES usuarios(id) ON DELETE CASCADE,
        id_usuario_reportado INT REFERENCES usuarios(id) ON DELETE CASCADE,
        id_elemento_reportado INT,
        tipo_elemento VARCHAR(30) DEFAULT 'OBJETO',
        motivo TEXT,
        descripcion TEXT,
        detalle TEXT,
        estado VARCHAR(20) DEFAULT 'PENDIENTE',
        creado_en TIMESTAMP DEFAULT NOW()
      );
    `);

    // Blindaje definitivo de columnas legadas y restricciones NOT NULL en reportes
    try {
      await dbPool.query(`
        DO $$
        DECLARE
          col_name TEXT;
        BEGIN
          -- Quitar NOT NULL y constraints de columnas legadas habituales en reportes
          FOREACH col_name IN ARRAY ARRAY[
            'id_elemento_reportado',
            'id_objeto_reportado',
            'id_usuario_reportado',
            'id_usuario_reportante',
            'usuario_reportado_id',
            'objeto_id',
            'id_objeto',
            'id_usuario',
            'usuario_id',
            'tipo_elemento',
            'tipo_reporte',
            'tipo',
            'descripcion',
            'detalle',
            'comentario',
            'actualizado_en'
          ]
          LOOP
            IF EXISTS (
              SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'reportes' AND column_name = col_name
            ) THEN
              BEGIN
                EXECUTE format('ALTER TABLE reportes ALTER COLUMN %I DROP NOT NULL', col_name);
              EXCEPTION WHEN OTHERS THEN NULL;
              END;
            END IF;

            -- Eliminar posibles restricciones CHECK NOT NULL automáticas
            BEGIN
              EXECUTE format('ALTER TABLE reportes DROP CONSTRAINT IF EXISTS reportes_%I_not_null', col_name);
            EXCEPTION WHEN OTHERS THEN NULL;
            END;
          END LOOP;

          -- Si tipo_elemento existe como ENUM (USER-DEFINED), convertir a VARCHAR(30)
          IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'reportes'
              AND column_name = 'tipo_elemento'
              AND (data_type = 'USER-DEFINED' OR udt_name = 'tipo_elemento' OR udt_name = 'tipo_elemento_reporte')
          ) THEN
            BEGIN
              ALTER TABLE reportes ALTER COLUMN tipo_elemento DROP DEFAULT;
            EXCEPTION WHEN OTHERS THEN NULL;
            END;
            ALTER TABLE reportes ALTER COLUMN tipo_elemento TYPE VARCHAR(30) USING tipo_elemento::text;
          END IF;

          -- Asegurar existencia de tipo_elemento
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'reportes' AND column_name = 'tipo_elemento'
          ) THEN
            ALTER TABLE reportes ADD COLUMN tipo_elemento VARCHAR(30) DEFAULT 'OBJETO';
          END IF;

          -- Asegurar existencia de id_elemento_reportado y sincronizar valores existentes
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'reportes' AND column_name = 'id_elemento_reportado'
          ) THEN
            ALTER TABLE reportes ADD COLUMN id_elemento_reportado INT;
          END IF;

          -- Asegurar existencia de reportante_id e id_usuario_reportante
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'reportes' AND column_name = 'reportante_id'
          ) THEN
            ALTER TABLE reportes ADD COLUMN reportante_id INT REFERENCES usuarios(id) ON DELETE CASCADE;
          END IF;

          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'reportes' AND column_name = 'id_usuario_reportante'
          ) THEN
            ALTER TABLE reportes ADD COLUMN id_usuario_reportante INT REFERENCES usuarios(id) ON DELETE CASCADE;
          END IF;

          -- Asegurar columnas complementarias si la tabla reportes existía previamente
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' AND table_name = 'reportes' AND column_name = 'objeto_id'
          ) THEN
            ALTER TABLE reportes ADD COLUMN objeto_id INT REFERENCES objetos(id) ON DELETE CASCADE;
          END IF;

          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' AND table_name = 'reportes' AND column_name = 'id_objeto'
          ) THEN
            ALTER TABLE reportes ADD COLUMN id_objeto INT REFERENCES objetos(id) ON DELETE CASCADE;
          END IF;

          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' AND table_name = 'reportes' AND column_name = 'usuario_reportado_id'
          ) THEN
            ALTER TABLE reportes ADD COLUMN usuario_reportado_id INT REFERENCES usuarios(id) ON DELETE CASCADE;
          END IF;

          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' AND table_name = 'reportes' AND column_name = 'id_usuario_reportado'
          ) THEN
            ALTER TABLE reportes ADD COLUMN id_usuario_reportado INT REFERENCES usuarios(id) ON DELETE CASCADE;
          END IF;

          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' AND table_name = 'reportes' AND column_name = 'motivo'
          ) THEN
            ALTER TABLE reportes ADD COLUMN motivo TEXT;
          END IF;

          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' AND table_name = 'reportes' AND column_name = 'descripcion'
          ) THEN
            ALTER TABLE reportes ADD COLUMN descripcion TEXT;
          END IF;

          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' AND table_name = 'reportes' AND column_name = 'detalle'
          ) THEN
            ALTER TABLE reportes ADD COLUMN detalle TEXT;
          END IF;

          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' AND table_name = 'reportes' AND column_name = 'estado'
          ) THEN
            ALTER TABLE reportes ADD COLUMN estado VARCHAR(20) DEFAULT 'PENDIENTE';
          END IF;

          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' AND table_name = 'reportes' AND column_name = 'creado_en'
          ) THEN
            ALTER TABLE reportes ADD COLUMN creado_en TIMESTAMP DEFAULT NOW();
          END IF;

          -- Actualizar registros existentes para que id_elemento_reportado no quede NULL si hay objeto_id o usuario_reportado_id
          UPDATE reportes 
          SET id_elemento_reportado = COALESCE(objeto_id, id_objeto, usuario_reportado_id, id_usuario_reportado, id_elemento_reportado, 1)
          WHERE id_elemento_reportado IS NULL;

          -- Convertir columna estado a VARCHAR si es un ENUM estricto para evitar errores de mayúsculas/minúsculas
          IF EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' AND table_name = 'reportes' AND column_name = 'estado' AND (data_type = 'USER-DEFINED' OR udt_name = 'estado_reporte')
          ) THEN
            BEGIN
              ALTER TABLE reportes ALTER COLUMN estado DROP DEFAULT;
            EXCEPTION WHEN OTHERS THEN NULL;
            END;
            ALTER TABLE reportes ALTER COLUMN estado TYPE VARCHAR(20) USING UPPER(estado::text);
            ALTER TABLE reportes ALTER COLUMN estado SET DEFAULT 'PENDIENTE';
          END IF;
        END $$;
      `);
      console.log('✓ Restricciones NOT NULL legadas liberadas y columnas de reportante y elemento aseguradas en reportes.');
    } catch (err) {
      console.warn('Nota sobre blindaje de reportes:', err.message);
    }

  } catch (error) {
    console.error('✗ Error durante la migración de Administración y Reportes:', error);
    throw error;
  }
}

module.exports = {
  migrateAdminAndReportes
};
