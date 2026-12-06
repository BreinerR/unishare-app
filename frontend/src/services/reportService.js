import api from './api';

/**
 * Servicio para gestión y envío de reportes por incumplimiento comunitario (HU-27)
 */
export const ReportService = {
  /**
   * Crea un reporte para un objeto o un usuario
   * POST /api/reportes
   */
  crearReporte: async ({ objeto_id, usuario_reportado_id, motivo }) => {
    return await api.post('/reportes', {
      objeto_id,
      usuario_reportado_id,
      motivo
    });
  },

  /**
   * Lista todos los reportes (solo administradores)
   * GET /api/reportes
   */
  getReportes: async (estado) => {
    const endpoint = estado ? `/reportes?estado=${encodeURIComponent(estado)}` : '/reportes';
    return await api.get(endpoint);
  },

  /**
   * Actualiza el estado de un reporte ('PENDIENTE', 'REVISADO', 'RESUELTO', 'DESCARTADO')
   * PATCH /api/reportes/:id
   */
  actualizarEstadoReporte: async (reporteId, estado) => {
    return await api.patch(`/reportes/${reporteId}`, { estado });
  }
};

export default ReportService;
