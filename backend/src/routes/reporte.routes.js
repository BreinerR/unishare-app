const { Router } = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { requireAdmin } = authMiddleware;
const {
  crearReporte,
  listarReportes,
  actualizarEstadoReporte
} = require('../controllers/reporte.controller');

const router = Router();

// HU-27: Crear un reporte (Cualquier usuario autenticado)
router.post('/', authMiddleware, crearReporte);

// HU-27: Consultar reportes (Exclusivo administradores)
router.get('/', authMiddleware, requireAdmin, listarReportes);

// HU-27: Actualizar estado de reporte (Exclusivo administradores)
router.patch('/:id', authMiddleware, requireAdmin, actualizarEstadoReporte);

module.exports = router;
