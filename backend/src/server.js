require('dotenv').config();
const app = require('./app');
const { pool } = require('./config/db');
const { migratePrestamosAndCalificaciones } = require('./db/migrate_prestamos_calificaciones');
const { migrateTruequesAndNotificaciones } = require('./db/migrate_trueques_notificaciones');
const { migrateAdminAndReportes } = require('./db/migrate_admin_reportes');

const PORT = process.env.PORT || 5000;

// Verificar conexión a base de datos y asegurar columnas requeridas (HU-04, HU-12 a HU-15, HU-05)
pool.query('SELECT NOW()')
  .then(async () => {
    console.log('✓ Conectado exitosamente a PostgreSQL');
    
    // Verificación y unificación de esquema en PostgreSQL
    try {
      await pool.query('ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS profile_image TEXT;');
      await pool.query('ALTER TABLE usuarios DROP COLUMN IF EXISTS foto_perfil;');
      console.log('✓ Esquema de usuarios unificado: profile_image (TEXT) activa.');

      // Asegurar tablas y columnas para el flujo de préstamos y calificaciones
      await migratePrestamosAndCalificaciones(pool);

      // Asegurar tablas y columnas para trueques, puntos de encuentro y notificaciones (HU-16 a HU-19)
      await migrateTruequesAndNotificaciones(pool);

      // Asegurar esquema para administración, moderación y reportes (HU-25 a HU-27)
      await migrateAdminAndReportes(pool);
    } catch (migErr) {
      console.warn('! Advertencia en verificación de esquema:', migErr.message);
    }

    app.listen(PORT, () => {
      console.log(`✓ Servidor UniShare escuchando en el puerto ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('✗ Error crítico al conectar a PostgreSQL:', err.message);
    process.exit(1);
  });
