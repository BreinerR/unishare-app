const db = require('../config/db');

/**
 * HU-19: Consultar notificaciones del usuario autenticado
 * GET /api/notificaciones
 */
const getMisNotificaciones = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const sql = `
      SELECT 
        id,
        COALESCE(usuario_id, id_usuario) AS usuario_id,
        COALESCE(titulo, 'Notificación') AS titulo,
        mensaje,
        COALESCE(tipo, 'TRANSACCION') AS tipo,
        COALESCE(referencia_id, id_transaccion) AS referencia_id,
        COALESCE(leida, estado_lectura, FALSE) AS leida,
        COALESCE(creado_en, fecha_creacion, NOW()) AS creado_en
      FROM notificaciones
      WHERE (usuario_id = $1 OR id_usuario = $1)
      ORDER BY COALESCE(creado_en, fecha_creacion, NOW()) DESC
      LIMIT 50;
    `;

    const result = await db.query(sql, [userId]);

    const countSql = `
      SELECT COUNT(*) AS no_leidas
      FROM notificaciones
      WHERE (usuario_id = $1 OR id_usuario = $1)
        AND (leida = FALSE OR estado_lectura = FALSE OR (leida IS NULL AND estado_lectura IS NULL));
    `;

    const countRes = await db.query(countSql, [userId]);
    const noLeidas = parseInt(countRes.rows[0]?.no_leidas || '0', 10);

    return res.status(200).json({
      success: true,
      total: result.rows.length,
      no_leidas: noLeidas,
      notificaciones: result.rows
    });
  } catch (error) {
    next(error);
  }
};

/**
 * HU-19: Marcar notificación específica como leída
 * PATCH /api/notificaciones/:id/leer
 */
const marcarLeida = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const sql = `
      UPDATE notificaciones 
      SET leida = TRUE, estado_lectura = TRUE 
      WHERE id = $1 AND (usuario_id = $2 OR id_usuario = $2)
      RETURNING *;
    `;

    const result = await db.query(sql, [id, userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Notificación no encontrada o no pertenece a tu cuenta.'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Notificación marcada como leída.',
      notificacion: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Marcar todas las notificaciones del usuario como leídas
 * PATCH /api/notificaciones/leer-todas
 */
const marcarTodasLeidas = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const sql = `
      UPDATE notificaciones 
      SET leida = TRUE, estado_lectura = TRUE 
      WHERE (usuario_id = $1 OR id_usuario = $1);
    `;

    await db.query(sql, [userId]);

    return res.status(200).json({
      success: true,
      message: 'Todas las notificaciones han sido marcadas como leídas.'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMisNotificaciones,
  marcarLeida,
  marcarTodasLeidas
};
