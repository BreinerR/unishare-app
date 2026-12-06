const db = require('../config/db');

/**
 * HU-16: Proponer un intercambio / trueque entre dos objetos comunitarios
 * POST /api/trueques
 */
const proponerTrueque = async (req, res, next) => {
  try {
    const solicitanteId = req.user.id;
    const {
      objeto_ofrecido_id,
      objeto_deseado_id,
      punto_encuentro_lat,
      punto_encuentro_lng,
      punto_encuentro_nombre,
      punto_encuentro
    } = req.body;

    // 1. Validaciones de presencia
    if (!objeto_ofrecido_id || !objeto_deseado_id) {
      return res.status(400).json({
        success: false,
        message: 'Debes indicar el objeto que ofreces y el objeto que deseas intercambiar.'
      });
    }

    if (Number(objeto_ofrecido_id) === Number(objeto_deseado_id)) {
      return res.status(400).json({
        success: false,
        message: 'No puedes ofrecer el mismo objeto que estás solicitando.'
      });
    }

    // 2. Verificar objeto ofrecido (debe pertenecer al solicitante)
    const ofrecidoRes = await db.query(
      `SELECT id, id_usuario, nombre, estado, imagenes, ubicacion 
       FROM objetos WHERE id = $1`,
      [objeto_ofrecido_id]
    );

    if (ofrecidoRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'El objeto que ofreces no existe en el catálogo.'
      });
    }

    const objetoOfrecido = ofrecidoRes.rows[0];
    if (Number(objetoOfrecido.id_usuario) !== Number(solicitanteId)) {
      return res.status(403).json({
        success: false,
        message: 'Solo puedes ofrecer objetos que te pertenezcan.'
      });
    }

    // 3. Verificar objeto deseado (debe existir y pertenecer a otro usuario)
    const deseadoRes = await db.query(
      `SELECT id, id_usuario, nombre, estado, tipo_disponibilidad, imagenes, ubicacion 
       FROM objetos WHERE id = $1`,
      [objeto_deseado_id]
    );

    if (deseadoRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'El objeto que deseas no existe o ha sido retirado.'
      });
    }

    const objetoDeseado = deseadoRes.rows[0];
    const propietarioId = objetoDeseado.id_usuario;

    if (Number(propietarioId) === Number(solicitanteId)) {
      return res.status(400).json({
        success: false,
        message: 'No puedes proponer un trueque a un objeto que ya te pertenece.'
      });
    }

    if (objetoDeseado.tipo_disponibilidad !== 'trueque' && objetoDeseado.tipo_disponibilidad !== 'ambos') {
      return res.status(400).json({
        success: false,
        message: 'El objeto solicitado no se encuentra habilitado para intercambio o trueque.'
      });
    }

    // 4. Verificar si ya existe una propuesta de trueque pendiente entre estos objetos
    const existingTrueque = await db.query(
      `SELECT id, estado FROM trueques 
       WHERE objeto_ofrecido_id = $1 AND objeto_deseado_id = $2 AND UPPER(estado::text) IN ('PENDIENTE', 'ACTIVA')`,
      [objeto_ofrecido_id, objeto_deseado_id]
    );

    if (existingTrueque.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: `Ya tienes una propuesta en curso (${existingTrueque.rows[0].estado}) para estos objetos.`
      });
    }

    const puntoNombre = punto_encuentro_nombre || req.body.punto_encuentro || objetoDeseado.ubicacion || 'Punto por convenir';
    const lat = punto_encuentro_lat ? parseFloat(punto_encuentro_lat) : null;
    const lng = punto_encuentro_lng ? parseFloat(punto_encuentro_lng) : null;

    // 5. Insertar trueque en estado PENDIENTE mapeando tanto punto_encuentro como punto_encuentro_nombre
    const insertQuery = `
      INSERT INTO trueques (
        objeto_ofrecido_id,
        objeto_deseado_id,
        solicitante_id,
        propietario_id,
        punto_encuentro,
        punto_encuentro_nombre,
        punto_encuentro_lat,
        punto_encuentro_lng,
        estado,
        creado_en,
        actualizado_en
      )
      VALUES ($1, $2, $3, $4, $5, $5, $6, $7, 'PENDIENTE', NOW(), NOW())
      RETURNING *;
    `;

    const values = [
      objeto_ofrecido_id,
      objeto_deseado_id,
      solicitanteId,
      propietarioId,
      puntoNombre,
      lat,
      lng
    ];

    const insertRes = await db.query(insertQuery, values);

    const nuevoTrueque = insertRes.rows[0];

    // 6. Notificación interna para el propietario en segundo plano (HU-19)
    db.query(
      `INSERT INTO notificaciones (
         usuario_id, id_usuario, titulo, mensaje, tipo, referencia_id, id_transaccion, leida, creado_en
       )
       VALUES ($1, $1, $2, $3, 'TRUEQUE', $4, $4, FALSE, NOW());`,
      [
        propietarioId,
        'Nueva Propuesta de Trueque',
        `${req.user.nombre || 'Un vecino'} te propuso intercambiar "${objetoOfrecido.nombre}" por tu "${objetoDeseado.nombre}". Punto sugerido: ${puntoNombre}.`,
        nuevoTrueque.id
      ]
    ).catch((notifErr) => console.warn('Advertencia en notificación de trueque:', notifErr.message));

    return res.status(201).json({
      success: true,
      message: 'Propuesta de trueque enviada exitosamente al propietario.',
      trueque: {
        ...nuevoTrueque,
        objeto_ofrecido_nombre: objetoOfrecido.nombre,
        objeto_deseado_nombre: objetoDeseado.nombre
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * HU-17: Consultar lista de trueques del usuario (recibidas y enviadas)
 * GET /api/trueques?tipo=recibidas|solicitadas|all&estado=PENDIENTE|...
 */
const getMisTrueques = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { tipo = 'all', estado } = req.query;

    let whereClauses = [];
    let queryParams = [userId];

    if (tipo === 'recibidas') {
      whereClauses.push('t.propietario_id = $1');
    } else if (tipo === 'solicitadas') {
      whereClauses.push('t.solicitante_id = $1');
    } else {
      whereClauses.push('(t.propietario_id = $1 OR t.solicitante_id = $1)');
    }

    if (estado && estado !== 'todos' && estado !== 'all') {
      queryParams.push(estado.toString().toUpperCase().trim());
      whereClauses.push(`UPPER(t.estado::text) = $${queryParams.length}`);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const sql = `
      SELECT 
        t.id,
        t.objeto_ofrecido_id,
        t.objeto_deseado_id,
        t.solicitante_id,
        t.propietario_id,
        UPPER(t.estado::text) AS estado,
        t.punto_encuentro_lat,
        t.punto_encuentro_lng,
        COALESCE(t.punto_encuentro_nombre, t.punto_encuentro) AS punto_encuentro_nombre,
        COALESCE(t.punto_encuentro, t.punto_encuentro_nombre) AS punto_encuentro,
        t.creado_en,
        t.actualizado_en,
        -- Datos del Objeto Ofrecido
        o_ofrecido.nombre AS objeto_ofrecido_nombre,
        o_ofrecido.imagenes AS objeto_ofrecido_imagenes,
        o_ofrecido.ubicacion AS objeto_ofrecido_ubicacion,
        o_ofrecido.categoria AS objeto_ofrecido_categoria,
        -- Datos del Objeto Deseado
        o_deseado.nombre AS objeto_deseado_nombre,
        o_deseado.imagenes AS objeto_deseado_imagenes,
        o_deseado.ubicacion AS objeto_deseado_ubicacion,
        o_deseado.categoria AS objeto_deseado_categoria,
        -- Datos del Solicitante
        u_sol.nombre AS solicitante_nombre,
        u_sol.correo AS solicitante_correo,
        u_sol.profile_image AS solicitante_foto,
        COALESCE(u_sol.reputacion, 5.0) AS solicitante_reputacion,
        u_sol.ubicacion_general AS solicitante_zona,
        -- Datos del Propietario
        u_prop.nombre AS propietario_nombre,
        u_prop.correo AS propietario_correo,
        u_prop.profile_image AS propietario_foto,
        COALESCE(u_prop.reputacion, 5.0) AS propietario_reputacion,
        u_prop.ubicacion_general AS propietario_zona
      FROM trueques t
      INNER JOIN objetos o_ofrecido ON t.objeto_ofrecido_id = o_ofrecido.id
      INNER JOIN objetos o_deseado ON t.objeto_deseado_id = o_deseado.id
      INNER JOIN usuarios u_sol ON t.solicitante_id = u_sol.id
      INNER JOIN usuarios u_prop ON t.propietario_id = u_prop.id
      ${whereSql}
      ORDER BY 
        CASE UPPER(t.estado::text) 
          WHEN 'PENDIENTE' THEN 1 
          WHEN 'ACTIVA' THEN 2 
          WHEN 'FINALIZADA' THEN 3 
          ELSE 4 
        END,
        t.creado_en DESC;
    `;

    const result = await db.query(sql, queryParams);

    return res.status(200).json({
      success: true,
      trueques: result.rows
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Consulta detalle de un trueque por su ID
 * GET /api/trueques/:id
 */
const getTruequeById = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const sql = `
      SELECT 
        t.*,
        UPPER(t.estado::text) AS estado,
        o_ofrecido.nombre AS objeto_ofrecido_nombre,
        o_ofrecido.imagenes AS objeto_ofrecido_imagenes,
        o_ofrecido.ubicacion AS objeto_ofrecido_ubicacion,
        o_deseado.nombre AS objeto_deseado_nombre,
        o_deseado.imagenes AS objeto_deseado_imagenes,
        o_deseado.ubicacion AS objeto_deseado_ubicacion,
        u_sol.nombre AS solicitante_nombre,
        u_sol.profile_image AS solicitante_foto,
        COALESCE(u_sol.reputacion, 5.0) AS solicitante_reputacion,
        u_prop.nombre AS propietario_nombre,
        u_prop.profile_image AS propietario_foto,
        COALESCE(u_prop.reputacion, 5.0) AS propietario_reputacion
      FROM trueques t
      INNER JOIN objetos o_ofrecido ON t.objeto_ofrecido_id = o_ofrecido.id
      INNER JOIN objetos o_deseado ON t.objeto_deseado_id = o_deseado.id
      INNER JOIN usuarios u_sol ON t.solicitante_id = u_sol.id
      INNER JOIN usuarios u_prop ON t.propietario_id = u_prop.id
      WHERE t.id = $1 AND (t.solicitante_id = $2 OR t.propietario_id = $2);
    `;

    const result = await db.query(sql, [id, userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Trueque no encontrado o no tienes permiso para consultarlo.'
      });
    }

    return res.status(200).json({
      success: true,
      trueque: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
};

/**
 * HU-17: Responder propuesta de trueque (Aceptar o Rechazar)
 * PATCH /api/trueques/:id/responder
 * Body: { accion: 'aceptar' | 'rechazar' } o { estado: 'ACTIVA' | 'RECHAZADA' }
 */
const responderTrueque = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const { accion, estado } = req.body;

    const decision = (accion || estado || '').toString().toUpperCase().trim();
    let nuevoEstado = null;
    if (decision.includes('ACEPT') || decision.includes('APROB') || decision.includes('ACT')) {
      nuevoEstado = 'ACTIVA';
    } else if (decision.includes('RECH')) {
      nuevoEstado = 'RECHAZADA';
    } else {
      return res.status(400).json({
        success: false,
        message: 'Debes indicar una acción válida: "aceptar" o "rechazar".'
      });
    }

    // Consultar el trueque y validar que el usuario sea el propietario del objeto deseado
    const truequeRes = await db.query(
      `SELECT t.*, 
              o_ofrecido.nombre AS objeto_ofrecido_nombre,
              o_deseado.nombre AS objeto_deseado_nombre
       FROM trueques t
       INNER JOIN objetos o_ofrecido ON t.objeto_ofrecido_id = o_ofrecido.id
       INNER JOIN objetos o_deseado ON t.objeto_deseado_id = o_deseado.id
       WHERE t.id = $1`,
      [id]
    );

    if (truequeRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Propuesta de trueque no encontrada.'
      });
    }

    const trueque = truequeRes.rows[0];

    // Solo el propietario del objeto deseado puede responder a la propuesta
    if (Number(trueque.propietario_id) !== Number(userId)) {
      return res.status(403).json({
        success: false,
        message: 'Solo el propietario receptor de la propuesta puede responder al trueque.'
      });
    }

    if (trueque.estado?.toUpperCase() !== 'PENDIENTE') {
      return res.status(400).json({
        success: false,
        message: `Esta propuesta ya se encuentra en estado "${trueque.estado}" y no puede ser modificada.`
      });
    }

    // Actualizar estado del trueque
    const updateRes = await db.query(
      `UPDATE trueques 
       SET estado = $1, actualizado_en = NOW() 
       WHERE id = $2 
       RETURNING *;`,
      [nuevoEstado, id]
    );

    // Si fue aceptada, actualizar estado de los objetos a 'intercambiado'
    if (nuevoEstado === 'ACTIVA') {
      await db.query(
        `UPDATE objetos SET estado = 'intercambiado' WHERE id IN ($1, $2);`,
        [trueque.objeto_ofrecido_id, trueque.objeto_deseado_id]
      );
    }

    // Notificación en segundo plano al solicitante (HU-19)
    const notifMsg = nuevoEstado === 'ACTIVA'
      ? `¡Trueque Aceptado! ${req.user.nombre || 'El propietario'} aceptó intercambiar "${trueque.objeto_deseado_nombre}" por tu "${trueque.objeto_ofrecido_nombre}". Punto de entrega: ${trueque.punto_encuentro_nombre || 'Por coordinar'}.`
      : `Tu propuesta de trueque para "${trueque.objeto_deseado_nombre}" ha sido rechazada por el propietario.`;

    db.query(
      `INSERT INTO notificaciones (
         usuario_id, id_usuario, titulo, mensaje, tipo, referencia_id, id_transaccion, leida, creado_en
       )
       VALUES ($1, $1, $2, $3, $4, $5, $5, FALSE, NOW());`,
      [
        trueque.solicitante_id,
        nuevoEstado === 'ACTIVA' ? '¡Trueque Aceptado!' : 'Trueque Rechazado',
        notifMsg,
        nuevoEstado === 'ACTIVA' ? 'TRUEQUE_ACEPTADO' : 'TRUEQUE_RECHAZADO',
        trueque.id
      ]
    ).catch((notifErr) => console.warn('Advertencia en notificación de respuesta de trueque:', notifErr.message));

    return res.status(200).json({
      success: true,
      message: `Propuesta de trueque ${nuevoEstado === 'ACTIVA' ? 'aceptada' : 'rechazada'} exitosamente.`,
      trueque: {
        ...updateRes.rows[0],
        estado: nuevoEstado
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * HU-18: Asociar o actualizar punto de encuentro sobre mapa
 * PATCH /api/trueques/:id/punto-encuentro
 * Body: { punto_encuentro_lat, punto_encuentro_lng, punto_encuentro_nombre, punto_encuentro }
 */
const actualizarPuntoEncuentro = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const {
      punto_encuentro_lat,
      punto_encuentro_lng,
      punto_encuentro_nombre,
      punto_encuentro
    } = req.body;

    const nombreLugar = (punto_encuentro_nombre || punto_encuentro || '').trim();
    if (!nombreLugar && (punto_encuentro_lat === undefined || punto_encuentro_lat === null)) {
      return res.status(400).json({
        success: false,
        message: 'Debes indicar el nombre del lugar o las coordenadas del punto de encuentro.'
      });
    }

    const truequeRes = await db.query(
      `SELECT t.*, 
              o_ofrecido.nombre AS objeto_ofrecido_nombre,
              o_deseado.nombre AS objeto_deseado_nombre
       FROM trueques t
       INNER JOIN objetos o_ofrecido ON t.objeto_ofrecido_id = o_ofrecido.id
       INNER JOIN objetos o_deseado ON t.objeto_deseado_id = o_deseado.id
       WHERE t.id = $1;`,
      [id]
    );

    if (truequeRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Trueque no encontrado.'
      });
    }

    const trueque = truequeRes.rows[0];

    const isSolicitante = Number(trueque.solicitante_id) === Number(userId);
    const isPropietario = Number(trueque.propietario_id) === Number(userId);

    if (!isSolicitante && !isPropietario) {
      return res.status(403).json({
        success: false,
        message: 'No eres parte de este trueque y no tienes autorización para modificar el punto de encuentro.'
      });
    }

    const lat = punto_encuentro_lat ? parseFloat(punto_encuentro_lat) : trueque.punto_encuentro_lat;
    const lng = punto_encuentro_lng ? parseFloat(punto_encuentro_lng) : trueque.punto_encuentro_lng;
    const lugarFinal = nombreLugar || trueque.punto_encuentro_nombre || 'Punto acordado';

    const updateRes = await db.query(
      `UPDATE trueques 
       SET punto_encuentro_lat = $1,
           punto_encuentro_lng = $2,
           punto_encuentro_nombre = $3,
           punto_encuentro = $3,
           actualizado_en = NOW() 
       WHERE id = $4 
       RETURNING *;`,
      [lat, lng, lugarFinal, id]
    );

    // Notificar a la contraparte sobre la actualización del punto de encuentro
    const destinatarioId = isSolicitante ? trueque.propietario_id : trueque.solicitante_id;
    db.query(
      `INSERT INTO notificaciones (
         usuario_id, id_usuario, titulo, mensaje, tipo, referencia_id, id_transaccion, leida, creado_en
       )
       VALUES ($1, $1, $2, $3, 'PUNTO_ENCUENTRO', $4, $4, FALSE, NOW());`,
      [
        destinatarioId,
        'Punto de Encuentro Actualizado',
        `${req.user.nombre || 'La otra parte'} ha actualizado el punto de encuentro para el trueque: "${lugarFinal}".`,
        trueque.id
      ]
    ).catch((notifErr) => console.warn('Advertencia en notificación de punto de encuentro:', notifErr.message));

    return res.status(200).json({
      success: true,
      message: 'Punto de encuentro actualizado exitosamente.',
      trueque: updateRes.rows[0]
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Finalizar trueque completado
 * PATCH /api/trueques/:id/finalizar
 */
const finalizarTrueque = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const truequeRes = await db.query(
      `SELECT * FROM trueques WHERE id = $1;`,
      [id]
    );

    if (truequeRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Trueque no encontrado.'
      });
    }

    const trueque = truequeRes.rows[0];
    const isParticipant =
      Number(trueque.solicitante_id) === Number(userId) ||
      Number(trueque.propietario_id) === Number(userId);

    if (!isParticipant) {
      return res.status(403).json({
        success: false,
        message: 'No tienes autorización para finalizar este trueque.'
      });
    }

    const updateRes = await db.query(
      `UPDATE trueques 
       SET estado = 'FINALIZADA', actualizado_en = NOW() 
       WHERE id = $1 
       RETURNING *;`,
      [id]
    );

    return res.status(200).json({
      success: true,
      message: 'El trueque ha sido marcado como finalizado.',
      trueque: updateRes.rows[0]
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  proponerTrueque,
  getMisTrueques,
  getTruequeById,
  responderTrueque,
  actualizarPuntoEncuentro,
  finalizarTrueque
};
