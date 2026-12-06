const { Router } = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { requireAdmin } = authMiddleware;
const {
  getUsers,
  toggleUserActive,
  toggleObjectVisibility
} = require('../controllers/admin.controller');

const router = Router();

// HU-25: Consultar todos los usuarios
router.get('/users', authMiddleware, requireAdmin, getUsers);

// HU-25: Activar o desactivar cuenta de usuario
router.patch('/users/:id/toggle-active', authMiddleware, requireAdmin, toggleUserActive);

// HU-26: Alternar visibilidad (ocultar/mostrar) de publicación
router.patch('/objects/:id/toggle-visibility', authMiddleware, requireAdmin, toggleObjectVisibility);

module.exports = router;
