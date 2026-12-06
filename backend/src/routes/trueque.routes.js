const { Router } = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const {
  proponerTrueque,
  getMisTrueques,
  getTruequeById,
  responderTrueque,
  actualizarPuntoEncuentro,
  finalizarTrueque
} = require('../controllers/trueque.controller');

const router = Router();

// Todas las rutas de trueques requieren autenticación (HU-16 a HU-18)
router.use(authMiddleware);

// HU-16: Proponer trueque
router.post('/', proponerTrueque);

// HU-17: Consultar lista de trueques
router.get('/', getMisTrueques);

// Consultar trueque específico
router.get('/:id', getTruequeById);

// HU-17: Aceptar o rechazar propuesta de trueque
router.patch('/:id/responder', responderTrueque);

// HU-18: Asociar o actualizar punto de encuentro sobre mapa
router.patch('/:id/punto-encuentro', actualizarPuntoEncuentro);

// Finalizar trueque
router.patch('/:id/finalizar', finalizarTrueque);

module.exports = router;
