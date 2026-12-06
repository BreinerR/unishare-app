const db = require('../config/db');

/**
 * HU-25: Listar todos los usuarios registrados en la plataforma
 * GET /api/admin/users
 */
const getUsers = async (req, res, next) => {
  try {
    const query = `
      SELECT 
        id, 
        uid_auth,
        nombre, 
        correo, 
        profile_image, 
        ubicacion_general, 
        reputacion, 
        rol, 
        COALESCE(activo, true) AS activo, 
        COALESCE(es_admin, false) AS es_admin, 
        fecha_registro
      FROM usuarios
      ORDER BY id DESC
    `;

    const result = await db.query(query);

    return res.status(200).json({
      success: true,
      count: result.rows.length,
      users: result.rows.map(user => ({
        ...user,
        activo: user.activo !== false,
        es_admin: Boolean(user.es_admin || user.rol === 'admin')
      }))
    });
  } catch (error) {
    next(error);
  }
};

/**
 * HU-25: Cambiar el estado de la cuenta (activo = true/false)
 * PATCH /api/admin/users/:id/toggle-active
 */
const toggleUserActive = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { activo } = req.body;

    // Verificar si el usuario existe
    const userRes = await db.query('SELECT id, activo, es_admin, rol FROM usuarios WHERE id = $1', [id]);
    if (userRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado.'
      });
    }

    const currentActive = userRes.rows[0].activo !== false;
    const newActive = typeof activo === 'boolean' ? activo : !currentActive;
    const nuevoEstadoCuenta = newActive ? 'activo' : 'inactivo';

    const updateQuery = `
      UPDATE usuarios 
      SET activo = $1, estado_cuenta = $2
      WHERE id = $3
      RETURNING id, nombre, correo, profile_image, ubicacion_general, reputacion, rol, activo, estado_cuenta, es_admin, fecha_registro
    `;

    const result = await db.query(updateQuery, [newActive, nuevoEstadoCuenta, id]);
    const updatedUser = result.rows[0];
    updatedUser.activo = updatedUser.activo !== false;
    updatedUser.es_admin = Boolean(updatedUser.es_admin || updatedUser.rol === 'admin');

    return res.status(200).json({
      success: true,
      message: `Cuenta de usuario ${newActive ? 'activada' : 'desactivada'} exitosamente.`,
      user: updatedUser
    });
  } catch (error) {
    next(error);
  }
};

/**
 * HU-26: Alternar la visibilidad de un objeto (oculto = true/false)
 * PATCH /api/admin/objects/:id/toggle-visibility
 */
const toggleObjectVisibility = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { oculto } = req.body;

    // Verificar si el objeto existe
    const objRes = await db.query('SELECT id, nombre, oculto FROM objetos WHERE id = $1', [id]);
    if (objRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Objeto no encontrado en la base de datos.'
      });
    }

    const currentOculto = Boolean(objRes.rows[0].oculto);
    const newOculto = typeof oculto === 'boolean' ? oculto : !currentOculto;

    const updateQuery = `
      UPDATE objetos 
      SET oculto = $1
      WHERE id = $2
      RETURNING id, id_usuario, nombre, descripcion, categoria, tipo_disponibilidad, ubicacion, imagenes, estado, oculto, fecha_publicacion
    `;

    const result = await db.query(updateQuery, [newOculto, id]);
    const updatedObject = result.rows[0];

    return res.status(200).json({
      success: true,
      message: `Publicación ${newOculto ? 'retirada/oculta del catálogo' : 'restaurada y visible en el catálogo'} exitosamente.`,
      object: updatedObject
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUsers,
  toggleUserActive,
  toggleObjectVisibility
};
