const db = require('../config/db');

/**
 * HU-27: Crear un nuevo reporte por incumplimiento comunitario
 * POST /api/reportes
 */
const crearReporte = async (req, res, next) => {
  try {
    const reportanteId = Number(req.user?.id || req.user?.id_usuario || req.body?.reportante_id || req.body?.id_usuario_reportante) || null;
    if (!reportanteId) {
      return res.status(401).json({ success: false, message: 'Usuario no autenticado para crear reporte.' });
    }

    let { objeto_id, usuario_reportado_id, motivo } = req.body;

    if (!motivo || typeof motivo !== 'string' || !motivo.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Debes proporcionar un motivo detallado para el reporte.'
      });
    }

    if (!objeto_id && !usuario_reportado_id) {
      return res.status(400).json({
        success: false,
        message: 'Debes especificar el objeto o usuario que deseas reportar.'
      });
    }

    // Si se reportó un objeto pero no se envió usuario_reportado_id, obtener el propietario del objeto
    if (objeto_id && !usuario_reportado_id) {
      const objRes = await db.query('SELECT id_usuario FROM objetos WHERE id = $1', [objeto_id]);
      if (objRes.rows.length > 0) {
        usuario_reportado_id = objRes.rows[0].id_usuario;
      }
    }

    const elementoReportadoId = objeto_id ? Number(objeto_id) : (usuario_reportado_id ? Number(usuario_reportado_id) : null);
    const tipoElemento = objeto_id ? 'OBJETO' : 'USUARIO';

    const insertQuery = `
      INSERT INTO reportes (
        reportante_id,
        id_usuario_reportante,
        objeto_id,
        id_objeto,
        usuario_reportado_id,
        id_usuario_reportado,
        id_elemento_reportado,
        tipo_elemento,
        motivo,
        estado
      )
      VALUES ($1, $1, $2, $2, $3, $3, $4, $5, $6, 'PENDIENTE')
      RETURNING *;
    `;

    const values = [
      reportanteId,
      objeto_id ? Number(objeto_id) : null,
      usuario_reportado_id ? Number(usuario_reportado_id) : null,
      elementoReportadoId,
      tipoElemento,
      motivo ? String(motivo).trim() : ''
    ];

    const result = await db.query(insertQuery, values);

    return res.status(201).json({
      success: true,
      message: 'Reporte registrado exitosamente. Nuestro equipo de moderación comunitaria lo revisará.',
      reporte: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
};

/**
 * HU-27: Consultar el listado completo de reportes registrados (Administradores)
 * GET /api/reportes
 */
const listarReportes = async (req, res, next) => {
  try {
    const { estado } = req.query;
    const conditions = [];
    const values = [];

    if (estado && ['PENDIENTE', 'REVISADO', 'RESUELTO', 'DESCARTADO'].includes(estado.toUpperCase())) {
      conditions.push(`r.estado = $1`);
      values.push(estado.toUpperCase());
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT 
        r.id,
        COALESCE(r.reportante_id, r.id_usuario_reportante) AS reportante_id,
        COALESCE(r.id_usuario_reportante, r.reportante_id) AS id_usuario_reportante,
        COALESCE(r.objeto_id, r.id_objeto, CASE WHEN r.tipo_elemento = 'OBJETO' THEN r.id_elemento_reportado ELSE NULL END) AS objeto_id,
        COALESCE(r.usuario_reportado_id, r.id_usuario_reportado, CASE WHEN r.tipo_elemento = 'USUARIO' THEN r.id_elemento_reportado ELSE NULL END) AS usuario_reportado_id,
        COALESCE(r.id_elemento_reportado, r.objeto_id, r.id_objeto, r.usuario_reportado_id, r.id_usuario_reportado) AS id_elemento_reportado,
        COALESCE(r.tipo_elemento, CASE WHEN r.objeto_id IS NOT NULL OR r.id_objeto IS NOT NULL THEN 'OBJETO' ELSE 'USUARIO' END) AS tipo_elemento,
        COALESCE(r.motivo, r.descripcion, r.detalle) AS motivo,
        r.estado,
        COALESCE(r.creado_en, r.fecha_creacion) AS creado_en,
        rep.nombre AS reportante_nombre,
        rep.correo AS reportante_correo,
        rep.profile_image AS reportante_foto,
        o.nombre AS objeto_nombre,
        o.descripcion AS objeto_descripcion,
        o.categoria AS objeto_categoria,
        o.imagenes AS objeto_imagenes,
        o.oculto AS objeto_oculto,
        u_rep.nombre AS reportado_nombre,
        u_rep.correo AS reportado_correo,
        u_rep.profile_image AS reportado_foto,
        COALESCE(u_rep.activo, true) AS reportado_activo
      FROM reportes r
      LEFT JOIN usuarios rep ON COALESCE(r.reportante_id, r.id_usuario_reportante) = rep.id
      LEFT JOIN objetos o ON COALESCE(r.objeto_id, r.id_objeto, CASE WHEN r.tipo_elemento = 'OBJETO' THEN r.id_elemento_reportado ELSE NULL END) = o.id
      LEFT JOIN usuarios u_rep ON COALESCE(r.usuario_reportado_id, r.id_usuario_reportado, CASE WHEN r.tipo_elemento = 'USUARIO' THEN r.id_elemento_reportado ELSE NULL END) = u_rep.id
      ${whereClause}
      ORDER BY COALESCE(r.creado_en, r.fecha_creacion) DESC, r.id DESC
    `;

    const result = await db.query(query, values);

    return res.status(200).json({
      success: true,
      count: result.rows.length,
      reportes: result.rows
    });
  } catch (error) {
    next(error);
  }
};

/**
 * HU-27: Actualizar estado de un reporte (Administradores)
 * PATCH /api/reportes/:id
 */
const actualizarEstadoReporte = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { estado } = req.body;

    const estadosValidos = ['PENDIENTE', 'REVISADO', 'RESUELTO', 'DESCARTADO'];
    if (!estado || !estadosValidos.includes(estado.toUpperCase())) {
      return res.status(400).json({
        success: false,
        message: `Estado inválido. Los estados permitidos son: ${estadosValidos.join(', ')}`
      });
    }

    const updateQuery = `
      UPDATE reportes
      SET estado = $1
      WHERE id = $2
      RETURNING *
    `;

    const result = await db.query(updateQuery, [estado.toUpperCase(), id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Reporte no encontrado.'
      });
    }

    return res.status(200).json({
      success: true,
      message: `Reporte actualizado a estado ${estado.toUpperCase()} exitosamente.`,
      reporte: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  crearReporte,
  listarReportes,
  actualizarEstadoReporte
};
