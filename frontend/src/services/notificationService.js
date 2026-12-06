import api from './api';

/**
 * Servicio para Centro de Notificaciones de Transacciones (HU-19)
 */
export const NotificationService = {
  /**
   * Obtener las notificaciones del usuario y contador de no leídas
   */
  async getMisNotificaciones() {
    return await api.get('/notificaciones');
  },

  /**
   * Marcar una notificación específica como leída
   * @param {number} id - ID de la notificación
   */
  async marcarLeida(id) {
    return await api.patch(`/notificaciones/${id}/leer`, {});
  },

  /**
   * Marcar todas las notificaciones pendientes como leídas
   */
  async marcarTodasLeidas() {
    return await api.patch('/notificaciones/leer-todas', {});
  }
};

export default NotificationService;
