import api from './api';

/**
 * Servicio para gestión de Trueques/Intercambios (HU-16, HU-17, HU-18)
 */
export const TradeService = {
  /**
   * HU-16 & HU-18: Proponer un trueque ofreciendo un objeto propio a cambio del deseado
   * @param {Object} data - { objeto_ofrecido_id, objeto_deseado_id, punto_encuentro_lat, punto_encuentro_lng, punto_encuentro_nombre, mensaje }
   */
  async proponerTrueque(data) {
    return await api.post('/trueques', data);
  },

  /**
   * HU-17: Obtener los trueques del usuario (recibidos y enviados)
   * @param {Object} params - { tipo: 'recibidas' | 'solicitadas' | 'all', estado: 'PENDIENTE' | 'ACTIVA' | 'RECHAZADA' | 'FINALIZADA' }
   */
  async getMisTrueques(params = {}) {
    const searchParams = new URLSearchParams();
    if (params.tipo) searchParams.append('tipo', params.tipo);
    if (params.estado && params.estado !== 'todos' && params.estado !== 'all') {
      searchParams.append('estado', params.estado.toString().toUpperCase());
    }
    const query = searchParams.toString();
    const endpoint = query ? `/trueques?${query}` : '/trueques';
    return await api.get(endpoint);
  },

  /**
   * Obtener detalle de un trueque por id
   */
  async getTruequeById(id) {
    return await api.get(`/trueques/${id}`);
  },

  /**
   * HU-17: Responder a propuesta de trueque (aceptar o rechazar)
   * @param {number} id - ID del trueque
   * @param {string} accion - 'aceptar' | 'rechazar'
   */
  async responderTrueque(id, accion) {
    return await api.patch(`/trueques/${id}/responder`, { accion });
  },

  /**
   * HU-18: Actualizar punto de encuentro convenido para el intercambio
   * @param {number} id - ID del trueque
   * @param {Object} punto - { punto_encuentro_lat, punto_encuentro_lng, punto_encuentro_nombre }
   */
  async actualizarPuntoEncuentro(id, punto) {
    return await api.patch(`/trueques/${id}/punto-encuentro`, punto);
  },

  /**
   * Finalizar trueque una vez entregados los artículos
   * @param {number} id - ID del trueque
   */
  async finalizarTrueque(id) {
    return await api.patch(`/trueques/${id}/finalizar`, {});
  }
};

export default TradeService;
