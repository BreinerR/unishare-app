const { Router } = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const {
  getMisNotificaciones,
  marcarLeida,
  marcarTodasLeidas
} = require('../controllers/notificacion.controller');

const router = Router();

// Todas las rutas de notificaciones requieren autenticación (HU-19)
router.use(authMiddleware);

// Consultar notificaciones del usuario
router.get('/', getMisNotificaciones);

// Marcar todas las notificaciones como leídas
router.patch('/leer-todas', marcarTodasLeidas);

// Marcar notificación específica como leída
router.patch('/:id/leer', marcarLeida);

module.exports = router;
